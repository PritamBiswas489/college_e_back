import test from "node:test";
import assert from "node:assert/strict";
import { Op } from "sequelize";
import { authorizePermission } from "../src/middlewares/authorizePermission.js";
import { authorizeRole } from "../src/middlewares/authorizeRole.js";
import { ResourceService } from "../src/Services/ResourceService.js";
import { RoleService } from "../src/Services/RoleService.js";
import { sequelize, AuditLog, ClassModel, OrgUnit, Permission, Role, RolePermission, Student, StudentEnrollment, User, UserProfile, UserRole } from "../src/libs/sequelize.js";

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
