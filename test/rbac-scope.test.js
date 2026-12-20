import test from "node:test";
import assert from "node:assert/strict";
import { Op } from "sequelize";
import { authorizePermission } from "../src/middlewares/authorizePermission.js";
import { authorizeRole } from "../src/middlewares/authorizeRole.js";
import { ResourceService } from "../src/Services/ResourceService.js";
import { RoleService } from "../src/Services/RoleService.js";
import { sequelize, Attendance, AcademicSession, AuditLog, ClassModel, OrgUnit, Permission, Role, RolePermission, Section, StaffAttendance, Student, StudentEnrollment, Subject, TeacherAssignment, User, UserProfile, UserRole } from "../src/libs/sequelize.js";

test("creating an institute defaults the parent to the caller's only circle", async (t) => {
  t.mock.method(OrgUnit, "findAll", async () => [{ id: "7" }]);
  t.mock.method(OrgUnit, "findByPk", async (id) => ({ id, type: "CIRCLE" }));
  t.mock.method(sequelize, "transaction", async (fn) => fn({}));
  let created;
  t.mock.method(OrgUnit, "create", async (values) => { created = values; return { id: "30", toJSON: () => ({ id: "30", ...values }) }; });
  const service = new ResourceService();
  service.audit = async () => {};
  const response = await service.createInstitute({ organizationIds: ["7", "17"], body: { name: "School", code: "S-1" } });
  assert.equal(response.statusCode, 201);
  assert.equal(created.parent_id, "7");
  assert.equal(created.type, "INSTITUTE");
});

test("attendance statistics are limited to the caller's organization scope and requested filters", async (t) => {
  const counts = [];
  t.mock.method(Attendance, "findAll", async (options) => { counts.push(options.where); return [{ status: "Present", count: 5 }, { status: "Absent", count: 2 }]; });
  t.mock.method(StaffAttendance, "count", async (options) => { counts.push(options.where); return 3; });
  const service = new ResourceService();
  const req = { organizationIds: ["institute-a", "institute-b"], query: { org_unit_id: "institute-a", class_id: "c1", attendance_date: "2025-01-02" } };

  const student = await service.studentAttendanceCount(req);
  assert.deepEqual(student, { success: true, data: { total: 7, summary: { present: 5, absent: 2, late: 0, leave: 0, total: 7 } } });
  assert.deepEqual(counts[0], { org_unit_id: "institute-a", class_id: "c1", attendance_date: "2025-01-02" });

  await service.teacherAttendanceCount({ organizationIds: ["institute-a"], query: {} });
  assert.deepEqual(counts[1], { org_unit_id: { [Op.in]: ["institute-a"] } });

  await assert.rejects(
    service.studentAttendanceCount({ organizationIds: ["institute-a"], query: { org_unit_id: "institute-z" } }),
    (error) => error.statusCode === 403,
  );
});

test("creating a class without an organization defaults to the caller's only institute", async (t) => {
  t.mock.method(OrgUnit, "findAll", async () => [{ id: "7" }]);
  let created;
  t.mock.method(ClassModel, "create", async (values) => { created = values; return { id: "40", toJSON: () => ({ id: "40", ...values }) }; });
  t.mock.method(ClassModel, "findOne", async () => null);
  const service = new ResourceService();
  service.audit = async () => {};
  const response = await service.createClass({ organizationIds: ["7"], body: { academic_session_id: "3", name: "XII", level: 12 } });
  assert.equal(response.statusCode, 201);
  assert.equal(created.org_unit_id, "7");
});

test("enrolling a student without an organization defaults to the caller's only institute", async (t) => {
  t.mock.method(OrgUnit, "findAll", async () => [{ id: "7" }]);
  t.mock.method(ClassModel, "findOne", async (options) => (options.where.org_unit_id === "7" ? { id: "40" } : null));
  t.mock.method(Section, "findOne", async () => ({ id: "50" }));
  let created;
  t.mock.method(StudentEnrollment, "create", async (values) => { created = values; return { id: "60", toJSON: () => ({ id: "60", ...values }) }; });
  const service = new ResourceService();
  service.audit = async () => {};
  const response = await service.enrollStudent({ organizationIds: ["7"], params: { id: "9" }, user: { id: "u1", roles: ["Super Super Admin"] }, body: { academic_session_id: "3", class_id: "40", section_id: "50", roll_number: "1" } });
  assert.equal(response.statusCode, 201);
  assert.equal(created.org_unit_id, "7");
});

test("listing students defaults to the caller's only institute", async (t) => {
  t.mock.method(OrgUnit, "findAll", async () => [{ id: "7" }]);
  t.mock.method(OrgUnit, "findOne", async () => ({ id: "7", parent_id: "c1" }));
  const replacements = [];
  t.mock.method(sequelize, "query", async (sql, options) => { replacements.push(options.replacements); return [{ total: 0 }]; });
  const service = new ResourceService();
  await service.listStudents({ organizationIds: ["7"], query: {} });
  assert.equal(replacements[0].instituteId, "7");
});

test("student attendance list is scoped to caller organizations and returns names with filters", async (t) => {
  const calls = [];
  t.mock.method(sequelize, "query", async (sql, options) => {
    calls.push({ sql, replacements: options.replacements });
    if (sql.includes("GROUP BY")) return [{ status: "Present", count: 2 }, { status: "Late", count: 1 }];
    return sql.includes("COUNT(") ? [{ total: 1 }] : [{ id: "5", student_name: "Asha", class_name: "X", section_name: "A" }];
  });
  const service = new ResourceService();
  const response = await service.listAttendance({ organizationIds: ["7", "8"], query: { class_id: "40", attendance_date: "2025-01-02", page: "1", limit: "10" } });
  assert.deepEqual(response.summary, { present: 2, absent: 0, late: 1, leave: 0, total: 3 });
  assert.equal(response.success, true);
  assert.equal(response.data[0].student_name, "Asha");
  assert.ok(calls[0].sql.includes("LEFT JOIN users AS marker ON marker.id = a.marked_by"));
  assert.equal(response.pagination.total, 1);
  assert.deepEqual(calls[0].replacements.organizationIds, ["7", "8"]);
  assert.equal(calls[0].replacements.class_id, "40");
  assert.ok(calls.every((call) => call.sql.includes("a.org_unit_id IN (:organizationIds)")));
});

test("permission scope comes only from assignments granting that permission and required role", async (t) => {
  const queries = [];
  t.mock.method(sequelize, "query", async (sql, options) => {
    queries.push({ sql, options });
    if (sql.includes("FROM user_roles")) return [{ role_name: "District Admin", org_unit_id: "district-a" }];
    return [{ id: "district-a" }, { id: "institute-a" }];
  });
  const req = { user: { id: "user-1", roles: ["District Admin", "Teacher"] }, organizationIds: ["district-a", "institute-a", "institute-b"] };
  let nextCalled = false;
  authorizeRole("District Admin")(req, {}, () => {});
  await authorizePermission("circles.create")(req, {}, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.deepEqual(req.organizationIds, ["district-a", "institute-a"]);
  assert.deepEqual(queries[0].options.replacements.allowedRoles, ["District Admin"]);
  assert.equal(queries[0].options.replacements.permissionCode, "circles.create");
  assert.deepEqual(queries[1].options.replacements.rootIds, ["district-a"]);
});

test("permission absent on allowed roles is denied", async (t) => {
  t.mock.method(sequelize, "query", async () => []);
  const req = { user: { id: "user-1", roles: ["Teacher", "District Admin"] }, requiredRoles: ["District Admin"] };
  let status;
  await authorizePermission("circles.create")(req, { status(value) { status = value; return this; }, json() {} }, () => assert.fail("not authorized"));
  assert.equal(status, 403);
});

test("user list is scoped and excludes password hashes", async (t) => {
  t.mock.method(UserRole, "findAll", async () => [{ user_id: "inside" }]);
  t.mock.method(User, "findAndCountAll", async (options) => {
    assert.deepEqual(options.where[Op.and][0].id[Op.in], ["inside"]);
    assert.deepEqual(options.attributes.exclude, ["password_hash"]);
    return { rows: [], count: 0 };
  });
  await new ResourceService().listUsers({ user: { roles: ["Institute Admin"] }, organizationIds: ["org-a"], query: {} });
});

test("user list attaches assigned role and org unit names", async (t) => {
  t.mock.method(UserRole, "findAll", async (options) => {
    if (options.attributes) return [{ user_id: "u1" }];
    return [{ user_id: "u1", role_id: "3", org_unit_id: "9" }, { user_id: "u1", role_id: "5", org_unit_id: "9" }];
  });
  t.mock.method(Role, "findAll", async () => [{ id: "3", name: "Teacher" }, { id: "5", name: "Class Teacher" }]);
  t.mock.method(OrgUnit, "findAll", async () => [{ id: "9", name: "Kolkata Central" }]);
  t.mock.method(User, "findAndCountAll", async () => ({ rows: [{ id: "u1", toJSON: () => ({ id: "u1", full_name: "Asha" }) }], count: 1 }));
  t.mock.method(UserProfile, "findAll", async () => [{ user_id: "u1", profile_picture: "/uploads/profiles/asha.png" }]);
  const result = await new ResourceService().listUsers({ user: { roles: ["Institute Admin"] }, organizationIds: ["org-a"], query: {} });
  assert.equal(result.data[0].role_name, "Teacher, Class Teacher");
  assert.equal(result.data[0].org_unit_name, "Kolkata Central");
  assert.equal(result.data[0].profile_picture, "/uploads/profiles/asha.png");
});

test("user search matches role names and organization names or types", async (t) => {
  t.mock.method(Role, "findAll", async () => [{ id: "3" }]);
  t.mock.method(OrgUnit, "findAll", async () => [{ id: "9" }]);
  t.mock.method(UserRole, "findAll", async (options) => {
    if (options.attributes?.[0] === "user_id" && options.where[Op.or]) {
      assert.deepEqual(options.where[Op.or][0].role_id[Op.in], ["3"]);
      assert.deepEqual(options.where[Op.or][1].org_unit_id[Op.in], ["9"]);
      return [{ user_id: "matched" }];
    }
    return [];
  });
  t.mock.method(User, "findAndCountAll", async (options) => {
    assert.deepEqual(options.where[Op.and][0][Op.or][3].id[Op.in], ["matched"]);
    return { rows: [], count: 0 };
  });
  await new ResourceService().listUsers({ user: { roles: ["Super Super Admin"] }, query: { search: "Institute" } });
});

test("user list filters by selected role and organization assignment", async (t) => {
  t.mock.method(UserRole, "findAll", async (options) => {
    if (options.where?.role_id === "4" && options.where?.org_unit_id === "7") return [{ user_id: "matched" }];
    return [];
  });
  t.mock.method(User, "findAndCountAll", async (options) => {
    assert.deepEqual(options.where[Op.and][0].id[Op.in], ["matched"]);
    return { rows: [], count: 0 };
  });
  await new ResourceService().listUsers({ user: { roles: ["Super Super Admin"] }, query: { role_id: "4", org_unit_id: "7" } });
});

test("academic organization lookup is scoped and exposes only lookup fields", async (t) => {
  t.mock.method(OrgUnit, "findAndCountAll", async ({ where, limit, offset }) => {
    assert.deepEqual(where.id[Op.in], ["17", "18"]);
    assert.equal(limit, 5);
    assert.equal(offset, 5);
    return { rows: [{ id: "17", name: "Institute", code: "INST", type: "INSTITUTE", address: "private" }], count: 6 };
  });
  const result = await new ResourceService().listAcademicOrganizations({
    organizationIds: ["17", "18"], query: { page: "2", limit: "5" },
  });
  assert.deepEqual(result.data, [{ id: "17", name: "Institute", code: "INST", type: "INSTITUTE" }]);
  assert.equal(result.pagination.total, 6);
});

test("academic staff lookup includes scoped assigned users without exposing private fields", async (t) => {
  t.mock.method(UserRole, "findAll", async ({ where, attributes, raw }) => {
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    assert.deepEqual(attributes, ["user_id"]);
    assert.equal(raw, true);
    return [{ user_id: "7" }, { user_id: "7" }, { user_id: "8" }];
  });
  t.mock.method(User, "findAndCountAll", async ({ where, attributes }) => {
    assert.deepEqual(where.id[Op.in], ["7", "8"]);
    assert.deepEqual(attributes.exclude, ["password_hash"]);
    return { rows: [{ id: "7", full_name: "Teacher", email: "private" }], count: 1 };
  });
  const result = await new ResourceService().listAcademicStaff({ organizationIds: ["17"], query: {} });
  assert.deepEqual(result.data, [{ id: "7", full_name: "Teacher" }]);
});

test("academic staff lookup intersects the selected organization with authorized scope", async (t) => {
  t.mock.method(UserRole, "findAll", async ({ where }) => {
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    assert.deepEqual(where[Op.and], [{ org_unit_id: "99" }]);
    return [];
  });
  t.mock.method(User, "findAndCountAll", async ({ where }) => {
    assert.deepEqual(where.id[Op.in], []);
    return { rows: [], count: 0 };
  });
  const result = await new ResourceService().listAcademicStaff({ organizationIds: ["17"], query: { org_unit_id: "99" } });
  assert.deepEqual(result.data, []);
});

test("class list filters within organization scope and returns related names", async (t) => {
  const record = { id: "1", org_unit_id: "17", academic_session_id: "8", name: "I" };
  t.mock.method(ClassModel, "findAndCountAll", async ({ where, limit, offset, order }) => {
    assert.deepEqual(where.org_unit_id[Op.in], ["17", "18"]);
    assert.deepEqual(where[Op.and], [{ org_unit_id: "17" }]);
    assert.equal(where.academic_session_id, "8");
    assert.equal(limit, 5);
    assert.equal(offset, 5);
    assert.deepEqual(order, [["created_at", "DESC"], ["id", "DESC"]]);
    return { rows: [{ ...record, toJSON: () => record }], count: 6 };
  });
  t.mock.method(OrgUnit, "findAll", async ({ where }) => {
    assert.deepEqual(where.id[Op.in], ["17"]);
    return [{ id: "17", name: "Institute" }];
  });
  t.mock.method(AcademicSession, "findAll", async ({ where }) => {
    assert.deepEqual(where.id[Op.in], ["8"]);
    return [{ id: "8", name: "2026-2027" }];
  });
  const result = await new ResourceService().listClasses({
    organizationIds: ["17", "18"],
    query: { org_unit_id: "17", academic_session_id: "8", page: "2", limit: "5" },
  });
  assert.deepEqual(result.data, [{ ...record, academic_session_name: "2026-2027", organization_name: "Institute" }]);
  assert.deepEqual(result.pagination, { page: 2, limit: 5, total: 6, pages: 2 });
});

test("class list keeps scope when filters are absent or outside scope", async (t) => {
  const filters = [{}, { org_unit_id: "99" }, { academic_session_id: "8" }];
  t.mock.method(ClassModel, "findAndCountAll", async ({ where }) => {
    const filter = filters.shift();
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    assert.deepEqual(where[Op.and], filter.org_unit_id ? [{ org_unit_id: filter.org_unit_id }] : undefined);
    assert.equal(where.academic_session_id, filter.academic_session_id);
    return { rows: [], count: 0 };
  });
  t.mock.method(OrgUnit, "findAll", () => assert.fail("No organizations should be fetched"));
  t.mock.method(AcademicSession, "findAll", () => assert.fail("No sessions should be fetched"));
  const service = new ResourceService();
  for (const query of [{}, { org_unit_id: "99" }, { academic_session_id: "8" }]) {
    assert.deepEqual((await service.listClasses({ organizationIds: ["17"], query })).data, []);
  }
});

test("section list limits class IDs to the selected organization and optional class within scope", async (t) => {
  const cases = [
    { query: {}, ids: ["1", "2"] },
    { query: { org_unit_id: "17" }, ids: ["1", "2"] },
    { query: { org_unit_id: "17", class_id: "2" }, ids: ["2"] },
    { query: { org_unit_id: "17", class_id: "3" }, ids: [] },
    { query: { org_unit_id: "99" }, ids: [] },
  ];
  let index = 0;
  t.mock.method(ClassModel, "findAll", async ({ where, attributes, raw }) => {
    const { query, ids } = cases[index];
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    assert.deepEqual(where[Op.and], query.org_unit_id ? [{ org_unit_id: query.org_unit_id }] : undefined);
    assert.equal(where.id, query.class_id);
    assert.deepEqual(attributes, ["id", "name", "org_unit_id"]);
    assert.equal(raw, true);
    return ids.map((id) => ({ id }));
  });
  t.mock.method(Section, "findAndCountAll", async ({ where }) => {
    assert.deepEqual(where.class_id[Op.in], cases[index].ids);
    index += 1;
    return { rows: [], count: 0 };
  });
  const service = new ResourceService();
  for (const { query } of cases) {
    assert.deepEqual((await service.listSections({ organizationIds: ["17"], query })).data, []);
  }
});

test("section list returns each class name and retains its class ID", async (t) => {
  t.mock.method(ClassModel, "findAll", async () => [{ id: "1", name: "I", org_unit_id: "17" }, { id: "12", name: "XII", org_unit_id: "18" }]);
  const rows = [
    { id: "31", class_id: "1", name: "A" },
    { id: "34", class_id: "12", name: "A" },
  ];
  t.mock.method(Section, "findAndCountAll", async () => ({
    rows: rows.map((row) => ({ ...row, toJSON: () => row })),
    count: 2,
  }));
  const result = await new ResourceService().listSections({ organizationIds: ["17"], query: { org_unit_id: "17" } });
  assert.deepEqual(result.data, [
    { ...rows[0], class_name: "I", class_org_unit_id: "17" },
    { ...rows[1], class_name: "XII", class_org_unit_id: "18" },
  ]);
  assert.deepEqual(Object.keys(result.data[0]), ["id", "class_id", "class_name", "class_org_unit_id", "name"]);
  assert.equal(result.pagination.total, 2);
});

test("subject list filters within scope and returns organization names", async (t) => {
  const record = { id: "1", org_unit_id: "17", name: "Science" };
  let call = 0;
  t.mock.method(Subject, "findAndCountAll", async ({ where, order }) => {
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    assert.deepEqual(where[Op.and], [{ org_unit_id: call++ === 0 ? "17" : "99" }]);
    assert.deepEqual(order, [["created_at", "DESC"], ["id", "DESC"]]);
    return call === 1 ? { rows: [{ ...record, toJSON: () => record }], count: 1 } : { rows: [], count: 0 };
  });
  t.mock.method(OrgUnit, "findAll", async ({ where }) => {
    assert.deepEqual(where.id[Op.in], ["17"]);
    return [{ id: "17", name: "Institute" }];
  });
  const service = new ResourceService();
  const result = await service.listSubjects({ organizationIds: ["17"], query: { org_unit_id: "17" } });
  assert.deepEqual(result.data, [{ ...record, organization_name: "Institute" }]);
  assert.deepEqual((await service.listSubjects({ organizationIds: ["17"], query: { org_unit_id: "99" } })).data, []);
});

test("teacher assignment list attaches related names while retaining IDs and scope", async (t) => {
  const record = {
    id: "1", teacher_id: "9007199254740993", academic_session_id: "2", org_unit_id: "17",
    class_id: "4", section_id: "5", subject_id: "6", created_at: "2026-12-19",
  };
  t.mock.method(TeacherAssignment, "findAndCountAll", async ({ where }) => {
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    return { rows: [{ ...record, toJSON: () => record }], count: 1 };
  });
  const related = [
    [User, "9007199254740993", "full_name", "Teacher One"],
    [AcademicSession, "2", "name", "2026-2027"],
    [OrgUnit, "17", "name", "Institute"],
    [ClassModel, "4", "name", "IV"],
    [Section, "5", "name", "A"],
    [Subject, "6", "name", "Science"],
  ];
  for (const [model, id, attribute, name] of related) {
    t.mock.method(model, "findAll", async ({ where, attributes, raw }) => {
      assert.deepEqual(where.id[Op.in], [id]);
      assert.deepEqual(attributes, ["id", attribute]);
      assert.equal(raw, true);
      return [{ id, [attribute]: name }];
    });
  }
  const result = await new ResourceService().listTeacherAssignments({ organizationIds: ["17"], query: {} });
  assert.deepEqual(result.data, [{
    ...record, teacher_name: "Teacher One", academic_session_name: "2026-2027",
    organization_name: "Institute", class_name: "IV", section_name: "A", subject_name: "Science",
  }]);
  assert.deepEqual(Object.keys(result.data[0]), [
    "id", "teacher_id", "teacher_name", "academic_session_id", "academic_session_name",
    "org_unit_id", "organization_name", "class_id", "class_name",
    "section_id", "section_name", "subject_id", "subject_name", "created_at",
  ]);
  assert.equal(result.pagination.total, 1);
});

test("empty teacher assignment lists do not query related records", async (t) => {
  t.mock.method(TeacherAssignment, "findAndCountAll", async () => ({ rows: [], count: 0 }));
  for (const model of [User, AcademicSession, OrgUnit, ClassModel, Section, Subject]) {
    t.mock.method(model, "findAll", () => assert.fail("Unexpected related-record query"));
  }
  const result = await new ResourceService().listTeacherAssignments({ organizationIds: ["17"], query: {} });
  assert.deepEqual(result.data, []);
});

test("teacher assignment filters and literal name search apply before pagination within scope", async (t) => {
  const cases = [
    { query: { org_unit_id: "17", class_id: "4", section_id: "5", subject_id: "6", teacher_search: "  AB%_  ", page: "2", limit: "5" }, teachers: ["7"] },
    { query: { org_unit_id: "99", teacher_search: "missing" }, teachers: [] },
    { query: { subject_id: "6", teacher_search: "   " }, teachers: null },
  ];
  let index = 0;
  t.mock.method(User, "findAll", async ({ where, attributes, raw }) => {
    const current = cases[index];
    assert.equal(where.attribute.fn, "strpos");
    assert.equal(where.attribute.args[0].fn, "lower");
    assert.equal(where.attribute.args[0].args[0].col, "full_name");
    assert.equal(where.attribute.args[1], current.query.teacher_search.trim().toLowerCase());
    assert.equal(where.logic[Op.gt], 0);
    assert.deepEqual(attributes, ["id"]);
    assert.equal(raw, true);
    return current.teachers.map((id) => ({ id }));
  });
  t.mock.method(TeacherAssignment, "findAndCountAll", async ({ where, limit, offset }) => {
    const { query, teachers } = cases[index++];
    assert.deepEqual(where.org_unit_id[Op.in], ["17"]);
    assert.deepEqual(where[Op.and], query.org_unit_id ? [{ org_unit_id: query.org_unit_id }] : undefined);
    for (const field of ["class_id", "section_id", "subject_id"]) assert.equal(where[field], query[field]);
    assert.deepEqual(where.teacher_id, teachers ? { [Op.in]: teachers } : undefined);
    assert.equal(limit, query.limit ? Number(query.limit) : 20);
    assert.equal(offset, query.page ? 5 : 0);
    return { rows: [], count: 0 };
  });
  const service = new ResourceService();
  for (const { query } of cases) {
    assert.deepEqual((await service.listTeacherAssignments({ organizationIds: ["17"], query })).data, []);
  }
});

test("student list applies optional class, section, and academic-session filters", async (t) => {
  t.mock.method(OrgUnit, "findOne", async () => ({ id: "17", parent_id: "7" }));
  t.mock.method(sequelize, "query", async (sql, { replacements }) => {
    assert.match(sql, /INNER JOIN student_enrollments AS se ON se\.student_id = s\.id/);
    assert.match(sql, /s\.active = TRUE/);
    if (sql.includes("COUNT(*)")) {
      assert.deepEqual(replacements, {
        instituteId: "17",
        classId: "5",
        sectionId: "6",
        academicSessionId: "8",
        search: "class",
      });
      assert.match(sql, /STRPOS\(LOWER\(COALESCE\(c\.name/);
      assert.match(sql, /STRPOS\(LOWER\(COALESCE\(s\.guardian_name/);
      assert.match(sql, /STRPOS\(LOWER\(COALESCE\(s\.guardian_mobile/);
      return [{ total: "0" }];
    }
    assert.match(sql, /LIMIT :limit OFFSET :offset/);
    assert.deepEqual(replacements, {
      instituteId: "17",
      classId: "5",
      sectionId: "6",
      academicSessionId: "8",
      search: "class",
      limit: 5,
      offset: 5,
    });
    return [];
  });
  const result = await new ResourceService().listStudents({
    organizationIds: ["17"],
    query: { institute_id: "17", class_id: "5", section_id: "6", academic_session_id: "8", search: "Class", page: "2", limit: "5" },
  });
  assert.deepEqual(result.data, []);
  assert.equal(result.pagination.page, 2);
  assert.equal(result.pagination.limit, 5);
});

test("student list includes only active students and keeps enrollment details", async (t) => {
  t.mock.method(OrgUnit, "findOne", async () => ({ id: "17", parent_id: "7" }));
  t.mock.method(sequelize, "query", async (sql, { replacements }) => {
    assert.match(sql, /s\.active = TRUE/);
    if (sql.includes("COUNT(*)")) {
      assert.deepEqual(replacements, { instituteId: "17" });
      return [{ total: "1" }];
    }
    assert.match(sql, /LIMIT :limit OFFSET :offset/);
    assert.deepEqual(replacements, { instituteId: "17", limit: 20, offset: 0 });
    return [{
      id: "1", admission_number: "A-1", full_name: "Active student", active: true,
      class_name: "Class I", section_name: "Section A", academic_session_name: "2026-2027",
      organization_name: "Institute", roll_number: "09",
    }];
  });

  const result = await new ResourceService().listStudents({
    organizationIds: ["17"],
    query: { institute_id: "17" },
  });
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].active, true);
  assert.equal(result.data[0].roll_number, "09");
  assert.equal(result.data[0].class_name, "Class I");
  assert.equal(result.data[0].section_name, "Section A");
  assert.equal(result.data[0].academic_session_name, "2026-2027");
  assert.equal(result.pagination.total, 1);
});

test("get student returns enrollment details limited to the authorized organizations", async (t) => {
  t.mock.method(Student, "findByPk", async (id, options) => {
    assert.equal(id, "1");
    assert.equal(options.raw, true);
    return { id: "1", full_name: "Student One", active: true };
  });
  t.mock.method(sequelize, "query", async (sql, { replacements }) => {
    assert.match(sql, /FROM student_enrollments AS se/);
    assert.match(sql, /se\.org_unit_id IN \(:organizationIds\)/);
    assert.deepEqual(replacements, { studentId: "1", organizationIds: ["17"] });
    return [{
      id: "enrollment-1", student_id: "1", academic_session_id: "8", academic_session_name: "2026-2027",
      org_unit_id: "17", organization_name: "Institute", class_id: "5", class_name: "Class I",
      section_id: "6", section_name: "Section A", roll_number: "09", status: "Active",
    }];
  });
  const result = await new ResourceService().getStudent({
    params: { id: "1" },
    user: { roles: ["Institute Admin"] },
    organizationIds: ["17"],
  });
  assert.equal(result.data.full_name, "Student One");
  assert.equal(result.data.enrollments[0].class_name, "Class I");
  assert.equal(result.data.enrollments[0].section_name, "Section A");
  assert.equal(result.data.enrollments[0].roll_number, "09");
});

test("student enrollment list returns related names without the student ID", async (t) => {
  t.mock.method(sequelize, "query", async (sql, { replacements }) => {
    const selectClause = sql.slice(sql.indexOf("SELECT"), sql.indexOf("FROM"));
    assert.doesNotMatch(selectClause, /student_id|academic_session_id|org_unit_id|class_id|section_id/);
    assert.match(sql, /academic_sessions AS academic_session/);
    assert.match(sql, /org_units AS org/);
    assert.match(sql, /classes AS c/);
    assert.match(sql, /sections AS sec/);
    assert.deepEqual(replacements, { studentId: "1", organizationIds: ["17"] });
    return [{
      id: "2", academic_session_name: "2026-2027", organization_name: "Institute",
      class_name: "Class I", section_name: "Section A", roll_number: "09", status: "Active",
    }];
  });
  const result = await new ResourceService().listEnrollments({
    params: { id: "1" },
    organizationIds: ["17"],
  });
  assert.equal(result.data[0].academic_session_name, "2026-2027");
  assert.equal(result.data[0].organization_name, "Institute");
  assert.equal(result.data[0].class_name, "Class I");
  assert.equal(result.data[0].section_name, "Section A");
});

test("academic updates and student status reject records outside scope", async (t) => {
  t.mock.method(ClassModel, "findOne", async (options) => {
    assert.deepEqual(options.where.org_unit_id[Op.in], ["org-a"]);
    return null;
  });
  t.mock.method(StudentEnrollment, "findOne", async () => null);
  t.mock.method(Student, "findByPk", async () => assert.fail("out-of-scope student should not be loaded"));
  const service = new ResourceService();
  const req = { user: { roles: ["Institute Admin"] }, organizationIds: ["org-a"], params: { id: "outside" }, body: {} };
  await assert.rejects(service.updateClass(req), { statusCode: 404 });
  await assert.rejects(service.updateStudentStatus(req), { statusCode: 404 });
});

test("protected administrator cannot have roles reassigned", async (t) => {
  t.mock.method(User, "findByPk", async () => ({ id: "protected", is_protected_admin: true }));
  const req = { params: { id: "protected" }, body: { assignments: [{ role_id: "1", org_unit_id: null }] } };
  await assert.rejects(new RoleService().updateUserRoles(req), { statusCode: 403 });
});

test("global user changes cannot affect assignments outside the permitted scope", async (t) => {
  const service = new ResourceService();
  const req = { user: { roles: ["Institute Admin"] }, organizationIds: ["org-a"] };
  t.mock.method(UserRole, "findAll", async () => [{ org_unit_id: "org-a" }, { org_unit_id: "org-b" }]);
  await service.requireUserScope(req, "shared-user");
  await assert.rejects(service.requireUserScope(req, "shared-user", true), { statusCode: 404 });
  await service.requireUserScope({ user: { roles: ["Super Super Admin"] } }, "shared-user", true);
});

test("district updates include the authorized organization scope", async (t) => {
  t.mock.method(OrgUnit, "findOne", async ({ where }) => {
    assert.deepEqual(where[Op.and][0].id[Op.in], ["district-a"]);
    return null;
  });
  await assert.rejects(new ResourceService().updateDistrict({
    organizationIds: ["district-a"], params: { id: "district-b" },
  }), { statusCode: 404 });
});

test("role permission replacement is validated and audited in one transaction", async (t) => {
  const roleId = "1";
  const permissionId = "2";
  const transaction = {};
  const events = [];
  t.mock.method(Role, "findByPk", async () => ({ id: roleId, name: "Teacher" }));
  t.mock.method(Permission, "count", async () => 1);
  t.mock.method(sequelize, "transaction", async (callback) => callback(transaction));
  t.mock.method(RolePermission, "findAll", async () => [{ permission_id: "old" }]);
  t.mock.method(RolePermission, "destroy", async (options) => { assert.equal(options.transaction, transaction); events.push("destroy"); });
  t.mock.method(RolePermission, "bulkCreate", async (rows, options) => {
    assert.equal(options.transaction, transaction);
    assert.deepEqual(rows, [{ role_id: roleId, permission_id: permissionId }]);
    events.push("create");
  });
  t.mock.method(AuditLog, "create", async (entry, options) => {
    assert.equal(options.transaction, transaction);
    assert.equal(entry.action, "ROLE_PERMISSIONS_UPDATED");
    events.push("audit");
  });
  const req = { params: { id: roleId }, body: { permission_ids: [permissionId] }, user: { id: "admin" } };
  await new RoleService().updatePermissions(req);
  assert.deepEqual(events, ["destroy", "create", "audit"]);
  req.body.permission_ids = [permissionId, permissionId];
  await assert.rejects(new RoleService().updatePermissions(req), { statusCode: 400 });
});

test("parent user cannot assign a role without an eligible higher-level assignment", async (t) => {
  t.mock.method(Role, "findByPk", async () => ({ name: "Teacher", level: 5 }));
  t.mock.method(sequelize, "query", async () => [[], {}]);
  await assert.rejects(new ResourceService().createUser({
    user: { id: "parent", roles: ["Institute Admin"] },
    organizationIds: ["2"],
    body: { full_name: "New User", email: "new@example.com", mobile: "123", role_id: "1", org_unit_id: "2" },
  }), { statusCode: 403 });
});
