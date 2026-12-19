import bcrypt from "bcrypt";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { sendTemporaryPasswordEmail } from "../services/emailService.js";
import { normalizeId } from "../utils/ids.js";
import { Op, col, fn } from "sequelize";
import {
  sequelize,
  OrgUnit,
  User,
  UserProfile,
  Role,
  UserRole,
  AcademicSession,
  ClassModel,
  Section,
  Subject,
  TeacherAssignment,
  Student,
  StudentEnrollment,
  Attendance,
  Holiday,
  AuditLog,
} from "../libs/sequelize.js";

export class ResourceService {
  error(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
  }

  async paginate(req, model, where = {}, searchFields = []) {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;
    let finalWhere = { ...where };
    if (req.query.search && searchFields.length) {
      const search = String(req.query.search).trim();
      finalWhere = { [Op.and]: [where, { [Op.or]: searchFields.map((field) => ({ [field]: { [Op.iLike]: `%${search}%` } })) }] };
    }
    const result = await model.findAndCountAll({
      where: finalWhere, limit, offset, order: [["created_at", "DESC"]],
      ...(model === User ? { attributes: { exclude: ["password_hash"] } } : {}),
    });
    return {
      success: true,
      data: result.rows,
      pagination: { page, limit, total: result.count, pages: Math.ceil(result.count / limit) },
    };
  }

  audit(req, action, entityType, entityId, oldValues = null, newValues = null) {
    return AuditLog.create({
      user_id: req.user.id,
      org_unit_id: req.organizationIds?.[0] || null,
      action,
      entity_type: entityType,
      entity_id: entityId,
      old_values: oldValues,
      new_values: newValues,
      ip_address: req.ip,
    }).catch(() => null);
  }

  async createDistrict(req) {
    const state = await OrgUnit.findOne({ where: { type: "STATE", active: true } });
    const district = await sequelize.transaction((transaction) => OrgUnit.create({
      name: req.body.name,
      code: req.body.code,
      type: "DISTRICT",
      parent_id: state?.id,
      address: req.body.address,
      active: true,
    }, { transaction }));
    await this.audit(req, "DISTRICT_CREATED", "org_unit", district.id, null, district.toJSON());
    return { statusCode: 201, body: { success: true, data: district } };
  }

  // Adds parent_name next to each row's parent_id so clients can show the parent organization's name.
  async withParentName(result) {
    const parentIds = [...new Set(result.data.map((unit) => unit.parent_id).filter(Boolean))];
    const parents = parentIds.length ? await OrgUnit.findAll({ where: { id: { [Op.in]: parentIds } }, attributes: ["id", "name"], raw: true }) : [];
    const names = new Map(parents.map((parent) => [String(parent.id), parent.name]));
    return { ...result, data: result.data.map((unit) => ({ ...unit.toJSON(), parent_name: names.get(String(unit.parent_id)) ?? null })) };
  }

  // Adds `countKey` to each row: the number of in-scope child units of `childType` under it.
  async withChildCount(req, result, childType, countKey) {
    const parentIds = result.data.map((unit) => unit.id);
    const childCounts = parentIds.length ? await OrgUnit.findAll({
      attributes: ["parent_id", [fn("COUNT", col("id")), "total"]],
      where: { parent_id: { [Op.in]: parentIds }, type: childType, id: { [Op.in]: req.organizationIds } },
      group: ["parent_id"],
      raw: true,
    }) : [];
    const counts = new Map(childCounts.map((row) => [String(row.parent_id), Number(row.total)]));
    return { ...result, data: result.data.map((unit) => ({ ...unit, [countKey]: counts.get(String(unit.id)) ?? 0 })) };
  }

  async listDistricts(req) {
    const result = await this.withParentName(await this.paginate(req, OrgUnit, { id: { [Op.in]: req.organizationIds }, type: "DISTRICT" }, ["name", "code"]));
    return this.withChildCount(req, result, "CIRCLE", "circle_count");
  }

  async getDistrict(req) {
    if (!req.organizationIds.includes(req.params.id)) throw this.error("District not found in scope", 404);
    return { success: true, data: await OrgUnit.findByPk(req.params.id) };
  }

  async updateDistrict(req) {
    const district = await OrgUnit.findOne({ where: { id: req.params.id, type: "DISTRICT", [Op.and]: [{ id: { [Op.in]: req.organizationIds } }] } });
    if (!district) throw this.error("District not found", 404);
    const oldValues = district.toJSON();
    await district.update({ name: req.body.name ?? district.name, code: req.body.code ?? district.code, address: req.body.address ?? district.address, active: req.body.active ?? district.active });
    await this.audit(req, "DISTRICT_UPDATED", "org_unit", district.id, oldValues, district.toJSON());
    return { success: true, data: district };
  }

  async hierarchyCreate(req, type, parentType) {
    const parent = await OrgUnit.findByPk(req.body.parent_id);
    if (!parent || parent.type !== parentType || !req.organizationIds.includes(parent.id)) {
      throw this.error(`Valid ${parentType.toLowerCase()} parent is required`);
    }
    const unit = await sequelize.transaction((transaction) => OrgUnit.create({
      name: req.body.name,
      code: req.body.code,
      type,
      parent_id: parent.id,
      address: req.body.address,
      active: true,
    }, { transaction }));
    await this.audit(req, `${type}_CREATED`, "org_unit", unit.id, null, unit.toJSON());
    return { statusCode: 201, body: { success: true, data: unit } };
  }

  createCircle(req) { return this.hierarchyCreate(req, "CIRCLE", "DISTRICT"); }
  createInstitute(req) { return this.hierarchyCreate(req, "INSTITUTE", "CIRCLE"); }
  async listCircles(req) {
    const result = await this.withParentName(await this.paginate(req, OrgUnit, { id: { [Op.in]: req.organizationIds }, type: "CIRCLE" }, ["name", "code"]));
    return this.withChildCount(req, result, "INSTITUTE", "institute_count");
  }
  // Adds student_count: distinct students with an Active enrollment in each institute.
  async withStudentCount(result) {
    const instituteIds = result.data.map((unit) => unit.id);
    const counts = instituteIds.length ? await StudentEnrollment.findAll({
      attributes: ["org_unit_id", [fn("COUNT", fn("DISTINCT", col("student_id"))), "total"]],
      where: { org_unit_id: { [Op.in]: instituteIds }, status: "Active" },
      group: ["org_unit_id"],
      raw: true,
    }) : [];
    const totals = new Map(counts.map((row) => [String(row.org_unit_id), Number(row.total)]));
    return { ...result, data: result.data.map((unit) => ({ ...unit, student_count: totals.get(String(unit.id)) ?? 0 })) };
  }

  // Lists institutes under a circle; when district_id is also given, the circle must belong to that district.
  async listInstitutes(req) {
    const { circle_id: circleId, district_id: districtId } = req.query;
    const where = { id: { [Op.in]: req.organizationIds }, type: "INSTITUTE" };
    if (circleId) {
      const circle = await OrgUnit.findOne({ where: { id: circleId, type: "CIRCLE", [Op.and]: [{ id: { [Op.in]: req.organizationIds } }] }, attributes: ["id", "parent_id"], raw: true });
      const belongsToDistrict = !districtId || (circle && String(circle.parent_id) === String(districtId));
      where.parent_id = circle && belongsToDistrict ? circle.id : { [Op.in]: [] };
    }
    return this.withStudentCount(await this.withParentName(await this.paginate(req, OrgUnit, where, ["name", "code"])));
  }

  async updateOrganization(req, type) {
    const unit = await OrgUnit.findOne({ where: { id: req.params.id, type, [Op.and]: [{ id: { [Op.in]: req.organizationIds } }] } });
    if (!unit) throw this.error(`${type[0]}${type.slice(1).toLowerCase()} not found`, 404);
    await unit.update({ name: req.body.name ?? unit.name, code: req.body.code ?? unit.code, address: req.body.address ?? unit.address, active: req.body.active ?? unit.active });
    await this.audit(req, `${type}_UPDATED`, "org_unit", unit.id, null, unit.toJSON());
    return { success: true, data: unit };
  }
  updateCircle(req) { return this.updateOrganization(req, "CIRCLE"); }
  updateInstitute(req) { return this.updateOrganization(req, "INSTITUTE"); }

  async listUsers(req) {
    const conditions = [];
    if (!req.user.roles?.includes("Super Super Admin")) {
      const assignments = await UserRole.findAll({
        where: { org_unit_id: { [Op.in]: req.organizationIds } },
        attributes: ["user_id"],
        raw: true,
      });
      conditions.push({ id: { [Op.in]: assignments.map((row) => row.user_id) } });
    }
    if (req.query.search) {
      const term = String(req.query.search).trim();
      const matchingIds = await this.userIdsMatchingAssignment(term);
      conditions.push({
        [Op.or]: [
          { full_name: { [Op.iLike]: `%${term}%` } },
          { email: { [Op.iLike]: `%${term}%` } },
          { mobile: { [Op.iLike]: `%${term}%` } },
          { id: { [Op.in]: matchingIds } },
        ],
      });
    }
    if (req.query.role_id || req.query.org_unit_id) {
      const where = {};
      if (req.query.role_id) where.role_id = req.query.role_id;
      if (req.query.org_unit_id) where.org_unit_id = req.query.org_unit_id;
      const matches = await UserRole.findAll({ where, attributes: ["user_id"], raw: true });
      conditions.push({ id: { [Op.in]: matches.map((row) => row.user_id) } });
    }
    const result = await this.paginate(req, User, conditions.length ? { [Op.and]: conditions } : {});
    result.data = await this.attachAssignments(result.data);
    if (result.data.length) {
      const profiles = await UserProfile.findAll({
        where: { user_id: { [Op.in]: result.data.map((user) => user.id) } },
        attributes: ["user_id", "employee_code", "designation", "gender", "date_of_birth"],
        raw: true,
      });
      const byUser = new Map(profiles.map((profile) => [String(profile.user_id), profile]));
      result.data = result.data.map((user) => {
        const profile = byUser.get(String(user.id)) || {};
        return {
          ...user,
          employee_code: profile.employee_code ?? null,
          designation: profile.designation ?? null,
          gender: profile.gender ?? null,
          date_of_birth: profile.date_of_birth ?? null,
        };
      });
    }
    return result;
  }

  async userIdsMatchingAssignment(term) {
    const pattern = `%${term}%`;
    const [roles, orgUnits] = await Promise.all([
      Role.findAll({ where: { name: { [Op.iLike]: pattern } }, attributes: ["id"], raw: true }),
      OrgUnit.findAll({ where: { [Op.or]: [{ name: { [Op.iLike]: pattern } }, { type: { [Op.iLike]: pattern } }] }, attributes: ["id"], raw: true }),
    ]);
    const assignments = await UserRole.findAll({
      where: {
        [Op.or]: [
          { role_id: { [Op.in]: roles.map((role) => role.id) } },
          { org_unit_id: { [Op.in]: orgUnits.map((unit) => unit.id) } },
        ],
      },
      attributes: ["user_id"],
      raw: true,
    });
    return assignments.map((row) => row.user_id);
  }

  async attachAssignments(users) {
    if (!users.length) return users;
    const assignments = await UserRole.findAll({
      where: { user_id: { [Op.in]: users.map((user) => user.id) } },
      raw: true,
    });
    const [roles, orgUnits, profiles] = await Promise.all([
      Role.findAll({ where: { id: { [Op.in]: [...new Set(assignments.map((row) => row.role_id))] } }, raw: true }),
      OrgUnit.findAll({ where: { id: { [Op.in]: [...new Set(assignments.map((row) => row.org_unit_id).filter(Boolean))] } }, attributes: ["id", "name"], raw: true }),
      UserProfile.findAll({ where: { user_id: { [Op.in]: users.map((user) => user.id) } }, attributes: ["user_id", "profile_picture"], raw: true }),
    ]);
    const roleNames = new Map(roles.map((role) => [String(role.id), role.name]));
    const orgNames = new Map(orgUnits.map((unit) => [String(unit.id), unit.name]));
    const pictures = new Map(profiles.map((profile) => [String(profile.user_id), profile.profile_picture]));
    return users.map((user) => {
      const own = assignments.filter((row) => String(row.user_id) === String(user.id));
      const joinUnique = (values) => [...new Set(values.filter(Boolean))].join(", ") || null;
      return {
        ...user.toJSON(),
        profile_picture: pictures.get(String(user.id)) || null,
        role_id: own[0]?.role_id ?? null,
        org_unit_id: own[0]?.org_unit_id ?? null,
        role_name: joinUnique(own.map((row) => roleNames.get(String(row.role_id)))),
        org_unit_name: joinUnique(own.map((row) => orgNames.get(String(row.org_unit_id)))),
      };
    });
  }


  async requireUserScope(req, userId, write = false) {
    if (req.user?.roles?.includes("Super Super Admin")) return;
    const assignments = await UserRole.findAll({ where: { user_id: userId }, raw: true });
    const inScope = (assignment) => assignment.org_unit_id && req.organizationIds.includes(assignment.org_unit_id);
    if (!assignments.some(inScope) || (write && !assignments.every(inScope))) {
      throw this.error("User not found in scope", 404);
    }
  }

  // Validates a role and organization pair against the requester's scope and permissions.
  async resolveAssignment(req, rawRoleId, rawOrgId) {
    const role_id = normalizeId(rawRoleId);
    const org_unit_id = rawOrgId ? normalizeId(rawOrgId) : null;

    if (rawOrgId && !org_unit_id) throw this.error("Invalid organization unit ID");
    if (org_unit_id && !req.organizationIds.includes(org_unit_id)) throw this.error("Organization unit outside scope", 403);
    const role = await Role.findByPk(role_id);
    if (!role) throw this.error("Role not found", 400);
    if (role.name === "Super Super Admin") throw this.error("The protected administrator role cannot be assigned", 403);
    if (!org_unit_id && role.name !== "Organization") throw this.error("Organization unit is required for this role", 400);
    if (!req.user.roles?.includes("Super Super Admin")) {
      if (!org_unit_id) throw this.error("Organization unit is required", 400);
      const [eligible] = await sequelize.query(
        `WITH RECURSIVE ancestors AS (
           SELECT id, parent_id FROM org_units WHERE id = :orgUnitId
           UNION ALL
           SELECT o.id, o.parent_id FROM org_units o JOIN ancestors a ON a.parent_id = o.id
         )
         SELECT 1 FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id
         JOIN role_permissions rp ON rp.role_id = r.id
         JOIN permissions p ON p.id = rp.permission_id
         WHERE ur.user_id = :userId AND p.code = 'users.create' AND r.level < :targetLevel
           AND (r.name = 'Organization' OR ur.org_unit_id IN (SELECT id FROM ancestors))
         LIMIT 1`,
        { replacements: { orgUnitId: org_unit_id, userId: req.user.id, targetLevel: role.level } }
      );
      if (!eligible.length) throw this.error("Cannot assign this role in the selected organization", 403);
    }
    return { role, role_id, org_unit_id };
  }

  async createUser(req) {
    const body = req.body || {};
    const { full_name, email, mobile } = body;
    const { role, role_id, org_unit_id } = await this.resolveAssignment(req, body.role_id, body.org_unit_id);
    let profile = body.profile;
    if (typeof profile === "string") {
      try { profile = JSON.parse(profile); } catch { profile = undefined; }
    }
    const profileInput = {
      ...(profile && typeof profile === "object" ? profile : {}),
      ...Object.fromEntries(["gender", "date_of_birth", "address"].filter((key) => body[key] !== undefined).map((key) => [key, body[key]])),
    };

    const temporaryPassword = body.password || crypto.randomBytes(9).toString("base64url").slice(0, 12);
    const profilePicture = req.file ? `/uploads/profiles/${req.file.filename}` : null;
    let employeeCode = null;
    const user = await sequelize.transaction(async (transaction) => {
      const created = await User.create({
        full_name,
        email: email.toLowerCase(),
        mobile,
        password_hash: await bcrypt.hash(temporaryPassword, 12),
        active: true,
        must_change_password: true,
        password_sent_at: new Date(),
      }, { transaction });
      await UserRole.create({ user_id: created.id, role_id, org_unit_id: org_unit_id || null }, { transaction });
      const createdProfile = await UserProfile.create({
        user_id: created.id,
        designation: role.name,
        gender: profileInput.gender || null,
        date_of_birth: profileInput.date_of_birth || null,
        address: profileInput.address || null,
        profile_picture: profilePicture,
      }, { transaction });
      // The employee code is derived from the profile ID, so it can only be set once the row exists.
      employeeCode = `EMP${String(createdProfile.id).padStart(6, "0")}`;
      await createdProfile.update({ employee_code: employeeCode }, { transaction });
      return created;
    });
    const emailResult = await sendTemporaryPasswordEmail(email.toLowerCase(), full_name, temporaryPassword).catch((error) => ({
      sent: false,
      reason: error.message,
    }));
    await this.audit(req, "USER_CREATED", "user", user.id, null, { full_name, email, mobile, role_id, org_unit_id });
    return {
      statusCode: 201,
      body: {
        success: true,
        data: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          mobile: user.mobile,
          active: user.active,
          mustChangePassword: true,
          passwordEmailSent: emailResult.sent,
          profilePicture,
          employeeCode,
          designation: role.name,
        },
      },
    };
  }

  async getUser(req) {
    await this.requireUserScope(req, req.params.id);
    const user = await User.findByPk(req.params.id, { attributes: { exclude: ["password_hash"] } });
    if (!user) throw this.error("User not found", 404);
    const [withAssignments] = await this.attachAssignments([user]);
    const profile = await UserProfile.findOne({ where: { user_id: user.id }, raw: true });
    return { success: true, data: { ...withAssignments, profile } };
  }

  async updateUser(req) {
    const user = await User.findByPk(req.params.id, { attributes: { exclude: ["password_hash"] } });
    if (!user) throw this.error("User not found", 404);
    const body = req.body || {};
    if (user.is_protected_admin &&
      ((body.active !== undefined && body.active !== true && body.active !== "true") ||
       (body.email && body.email.toLowerCase() !== user.email))) {
      throw this.error("The protected administrator cannot be deactivated or reassigned", 403);
    }
    await this.requireUserScope(req, user.id, true);

    // The form submits the role and organization together; they are only replaced when the pair differs from the user's current assignments.
    let assignment = null;
    if (body.role_id) {
      const resolved = await this.resolveAssignment(req, body.role_id, body.org_unit_id);
      const current = await UserRole.findAll({ where: { user_id: user.id }, raw: true });
      const unchanged = current.some((row) => String(row.role_id) === String(resolved.role_id) &&
        String(row.org_unit_id ?? "") === String(resolved.org_unit_id ?? ""));
      if (!unchanged) {
        if (user.is_protected_admin) throw this.error("The protected administrator cannot be reassigned", 403);
        assignment = resolved;
      }
    }

    const oldValues = user.toJSON();
    const blankToNull = (value) => (value === "" ? null : value);
    await user.update({
      full_name: body.full_name || user.full_name,
      email: body.email ? body.email.toLowerCase() : user.email,
      mobile: body.mobile === undefined ? user.mobile : blankToNull(body.mobile),
      active: body.active === undefined ? user.active : body.active === true || body.active === "true",
      updated_at: new Date(),
    });
    if (assignment) {
      await sequelize.transaction(async (transaction) => {
        await UserRole.destroy({ where: { user_id: user.id }, transaction });
        await UserRole.create({ user_id: user.id, role_id: assignment.role_id, org_unit_id: assignment.org_unit_id }, { transaction });
      });
    }
    let profile = body.profile;
    if (typeof profile === "string") {
      try { profile = JSON.parse(profile); } catch { profile = undefined; }
    }
    // Changing the role also updates the designation to the new role's name.
    const designation = assignment ? assignment.role.name : undefined;
    let profileRecord = await UserProfile.findOne({ where: { user_id: user.id } });
    if (profileRecord) {
      const oldPicture = profileRecord.profile_picture;
      const updateValues = {};
      if (body.employee_code !== undefined) updateValues.employee_code = body.employee_code;
      if (body.gender !== undefined) updateValues.gender = blankToNull(body.gender);
      if (body.date_of_birth !== undefined) updateValues.date_of_birth = blankToNull(body.date_of_birth);
      if (body.address !== undefined) updateValues.address = blankToNull(body.address);
      if (profile?.employee_code !== undefined) updateValues.employee_code = profile.employee_code;
      if (profile?.designation !== undefined) updateValues.designation = profile.designation;
      if (profile?.gender !== undefined) updateValues.gender = blankToNull(profile.gender);
      if (profile?.date_of_birth !== undefined) updateValues.date_of_birth = blankToNull(profile.date_of_birth);
      if (profile?.address !== undefined) updateValues.address = blankToNull(profile.address);
      if (designation !== undefined) updateValues.designation = designation;
      if (req.file) updateValues.profile_picture = `/uploads/profiles/${req.file.filename}`;
      await profileRecord.update({ ...updateValues, updated_at: new Date() });
      if (req.file && oldPicture?.startsWith("/uploads/profiles/")) {
        const absoluteOldPath = path.resolve(process.cwd(), oldPicture.slice(1));
        fs.rm(absoluteOldPath, { force: true }).catch(() => null);
      }
    } else if (req.file || profile) {
      await UserProfile.create({
        user_id: user.id,
        employee_code: profile?.employee_code,
        designation: designation ?? profile?.designation,
        gender: profile?.gender,
        date_of_birth: profile?.date_of_birth,
        address: profile?.address,
        profile_picture: req.file ? `/uploads/profiles/${req.file.filename}` : null,
      });
    }
    await this.audit(req, "USER_UPDATED", "user", user.id, oldValues, user.toJSON());
    return { success: true, data: user };
  }

  async updateUserStatus(req) {
    const user = await User.findByPk(req.params.id, { attributes: { exclude: ["password_hash"] } });
    if (!user) throw this.error("User not found", 404);
    if (user.is_protected_admin && req.body.active !== true) throw this.error("The protected administrator cannot be deactivated", 403);
    await this.requireUserScope(req, user.id, true);
    await user.update({ active: Boolean(req.body.active), updated_at: new Date() });
    await this.audit(req, "USER_STATUS_CHANGED", "user", user.id, null, { active: user.active });
    return { success: true, data: user };
  }

  async deleteUser(req) {
    const user = await User.findByPk(req.params.id, { attributes: { exclude: ["password_hash"] } });
    if (!user) throw this.error("User not found", 404);
    if (user.is_protected_admin) throw this.error("The protected administrator cannot be deleted", 403);
    await this.requireUserScope(req, user.id, true);
    await user.update({ active: false, updated_at: new Date() });
    await this.audit(req, "USER_DEACTIVATED", "user", user.id, null, { active: false });
    return { success: true, message: "User deactivated", data: null };
  }

  crudConfig(name) {
    const configs = {
      academicSession: [AcademicSession, ["name","start_date","end_date","active"], "ACADEMIC_SESSION"],
      class: [ClassModel, ["academic_session_id","org_unit_id","name","level","active"], "CLASS"],
      section: [Section, ["class_id","name","room","active"], "SECTION"],
      subject: [Subject, ["org_unit_id","name","code","active"], "SUBJECT"],
      teacherAssignment: [TeacherAssignment, ["teacher_id","academic_session_id","org_unit_id","class_id","section_id","subject_id"], "TEACHER_ASSIGNMENT"],
      holiday: [Holiday, ["org_unit_id","name","holiday_date","recurring"], "HOLIDAY"],
    };
    return configs[name];
  }

  async crudScope(req, name) {
    if (name === "academicSession") return {};
    if (name === "section") {
      const classes = await ClassModel.findAll({
        where: { org_unit_id: { [Op.in]: req.organizationIds } },
        attributes: ["id"], raw: true,
      });
      return { class_id: { [Op.in]: classes.map((item) => item.id) } };
    }
    return { org_unit_id: { [Op.in]: req.organizationIds } };
  }

  async validateCrudScope(req, name, values) {
    if (name === "academicSession") return;
    if (name === "section") {
      const parent = await ClassModel.findOne({
        where: { id: values.class_id, org_unit_id: { [Op.in]: req.organizationIds } },
      });
      if (!parent) throw this.error("Class not found in scope", 403);
      return;
    }
    if (!values.org_unit_id || !req.organizationIds.includes(values.org_unit_id)) {
      throw this.error("Organization unit outside scope", 403);
    }
    if (name === "teacherAssignment") {
      const [classRecord, section, subject, teacher] = await Promise.all([
        ClassModel.findOne({ where: { id: values.class_id, org_unit_id: values.org_unit_id, academic_session_id: values.academic_session_id } }),
        Section.findOne({ where: { id: values.section_id, class_id: values.class_id } }),
        Subject.findOne({ where: { id: values.subject_id, org_unit_id: values.org_unit_id } }),
        UserRole.findOne({ where: { user_id: values.teacher_id, org_unit_id: values.org_unit_id } }),
      ]);
      if (!classRecord || !section || !subject || !teacher) {
        throw this.error("Teacher, class, section, session and subject must belong to the selected institute", 400);
      }
    }
  }

  async crudList(req, name) {
    const [model] = this.crudConfig(name);
    return this.paginate(req, model, await this.crudScope(req, name));
  }

  async crudCreate(req, name) {
    const [model, fields, auditName] = this.crudConfig(name);
    const values = Object.fromEntries(fields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
    await this.validateCrudScope(req, name, values);
    const item = await model.create(values);
    await this.audit(req, `${auditName}_CREATED`, name, item.id, null, item.toJSON());
    return { statusCode: 201, body: { success: true, data: item } };
  }

  async crudUpdate(req, name) {
    const [model, fields, auditName] = this.crudConfig(name);
    const item = await model.findOne({ where: { id: req.params.id, ...await this.crudScope(req, name) } });
    if (!item) throw this.error(`${name} not found`, 404);
    const oldValues = item.toJSON();
    const values = Object.fromEntries(fields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
    await this.validateCrudScope(req, name, { ...oldValues, ...values });
    await item.update(values);
    await this.audit(req, `${auditName}_UPDATED`, name, item.id, oldValues, item.toJSON());
    return { success: true, data: item };
  }

  async crudDelete(req, name) {
    const [model, fields, auditName] = this.crudConfig(name);
    const item = await model.findOne({ where: { id: req.params.id, ...await this.crudScope(req, name) } });
    if (!item) throw this.error(`${name} not found`, 404);
    await item.destroy();
    await this.audit(req, `${auditName}_DELETED`, name, item.id, item.toJSON(), null);
    return { success: true, message: `${name} deleted`, data: null };
  }

  listAcademicSessions(req) { return this.crudList(req, "academicSession"); }
  createAcademicSession(req) { return this.crudCreate(req, "academicSession"); }
  updateAcademicSession(req) { return this.crudUpdate(req, "academicSession"); }
  deleteAcademicSession(req) { return this.crudDelete(req, "academicSession"); }
  listClasses(req) { return this.crudList(req, "class"); }
  createClass(req) { return this.crudCreate(req, "class"); }
  updateClass(req) { return this.crudUpdate(req, "class"); }
  deleteClass(req) { return this.crudDelete(req, "class"); }
  listSections(req) { return this.crudList(req, "section"); }
  createSection(req) { return this.crudCreate(req, "section"); }
  updateSection(req) { return this.crudUpdate(req, "section"); }
  deleteSection(req) { return this.crudDelete(req, "section"); }
  listSubjects(req) { return this.crudList(req, "subject"); }
  createSubject(req) { return this.crudCreate(req, "subject"); }
  updateSubject(req) { return this.crudUpdate(req, "subject"); }
  deleteSubject(req) { return this.crudDelete(req, "subject"); }
  listTeacherAssignments(req) { return this.crudList(req, "teacherAssignment"); }
  createTeacherAssignment(req) { return this.crudCreate(req, "teacherAssignment"); }
  updateTeacherAssignment(req) { return this.crudUpdate(req, "teacherAssignment"); }
  deleteTeacherAssignment(req) { return this.crudDelete(req, "teacherAssignment"); }
  listHolidays(req) { return this.crudList(req, "holiday"); }
  createHoliday(req) { return this.crudCreate(req, "holiday"); }
  updateHoliday(req) { return this.crudUpdate(req, "holiday"); }
  deleteHoliday(req) { return this.crudDelete(req, "holiday"); }

  // Students are listed for one institute. district_id and circle_id are optional checks: when given, the institute must sit under them.
  async listStudents(req) {
    const { district_id: districtId, circle_id: circleId, institute_id: instituteId } = req.query;
    if (!instituteId) throw this.error("Select an institute to list students", 400);
    const institute = await OrgUnit.findOne({ where: { id: instituteId, type: "INSTITUTE", [Op.and]: [{ id: { [Op.in]: req.organizationIds } }] }, attributes: ["id", "parent_id"], raw: true });
    let inScope = Boolean(institute);
    if (inScope && circleId) inScope = String(institute.parent_id) === String(circleId);
    if (inScope && districtId) {
      const circle = await OrgUnit.findOne({ where: { id: institute.parent_id, type: "CIRCLE" }, attributes: ["parent_id"], raw: true });
      inScope = Boolean(circle) && String(circle.parent_id) === String(districtId);
    }
    const enrollments = inScope ? await StudentEnrollment.findAll({ where: { org_unit_id: institute.id }, attributes: ["student_id"] }) : [];
    const ids = [...new Set(enrollments.map((row) => row.student_id))];
    return this.paginate(req, Student, { id: { [Op.in]: ids } }, ["full_name", "admission_number"]);
  }

  async createStudent(req) {
    const fields = ["admission_number","full_name","date_of_birth","gender","guardian_name","guardian_mobile","address","active"];
    const values = Object.fromEntries(fields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
    const student = await sequelize.transaction(async (transaction) => {
      const created = await Student.create({ active: true, ...values }, { transaction });
      await AuditLog.create({
        user_id: req.user.id, org_unit_id: req.organizationIds?.[0] || null,
        action: "STUDENT_CREATED", entity_type: "student", entity_id: created.id,
        new_values: created.toJSON(), ip_address: req.ip,
      }, { transaction });
      return created;
    });
    return { statusCode: 201, body: { success: true, data: student } };
  }

  async getStudent(req) {
    const enrollment = await StudentEnrollment.findOne({ where: { student_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } } });
    if (!enrollment && !req.user.roles?.includes("Super Super Admin")) throw this.error("Student not found in scope", 404);
    return { success: true, data: await Student.findByPk(req.params.id) };
  }

  async updateStudent(req) {
    const enrollment = await StudentEnrollment.findOne({ where: { student_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } } });
    if (!enrollment && !req.user.roles?.includes("Super Super Admin")) throw this.error("Student not found in scope", 404);
    const student = await Student.findByPk(req.params.id);
    if (!student) throw this.error("Student not found", 404);
    const oldValues = student.toJSON();
    const fields = ["admission_number","full_name","date_of_birth","gender","guardian_name","guardian_mobile","address","active"];
    await student.update(Object.fromEntries(fields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]])));
    await this.audit(req, "STUDENT_UPDATED", "student", student.id, oldValues, student.toJSON());
    return { success: true, data: student };
  }

  async updateStudentStatus(req) {
    const enrollment = await StudentEnrollment.findOne({ where: { student_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } } });
    if (!enrollment && !req.user.roles?.includes("Super Super Admin")) throw this.error("Student not found in scope", 404);
    const student = await Student.findByPk(req.params.id);
    if (!student) throw this.error("Student not found", 404);
    await student.update({ active: Boolean(req.body.active), updated_at: new Date() });
    await this.audit(req, "STUDENT_STATUS_CHANGED", "student", student.id, null, { active: student.active });
    return { success: true, data: student };
  }

  async enrollStudent(req) {
    const { academic_session_id, org_unit_id, class_id, section_id, roll_number, status } = req.body;
    if (!req.organizationIds.includes(org_unit_id)) throw this.error("Organization unit outside scope", 403);
    if (!req.user.roles?.includes("Super Super Admin")) {
      const [scoped, anyEnrollment, createdByUser] = await Promise.all([
        StudentEnrollment.findOne({ where: { student_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } } }),
        StudentEnrollment.findOne({ where: { student_id: req.params.id } }),
        AuditLog.findOne({ where: { entity_type: "student", entity_id: req.params.id, action: "STUDENT_CREATED", user_id: req.user.id } }),
      ]);
      if (!scoped && (anyEnrollment || !createdByUser)) throw this.error("Student not found in scope", 404);
    }
    const [classRecord, section] = await Promise.all([
      ClassModel.findOne({ where: { id: class_id, org_unit_id, academic_session_id } }),
      Section.findOne({ where: { id: section_id, class_id } }),
    ]);
    if (!classRecord || !section) throw this.error("Class, section, session and institute are inconsistent", 400);
    const enrollment = await StudentEnrollment.create({
      student_id: req.params.id,
      academic_session_id,
      org_unit_id,
      class_id,
      section_id,
      roll_number,
      status: status || "Active",
    });
    await this.audit(req, "STUDENT_ENROLLED", "student_enrollment", enrollment.id, null, enrollment.toJSON());
    return { statusCode: 201, body: { success: true, data: enrollment } };
  }

  async listEnrollments(req) {
    return {
      success: true,
      data: await StudentEnrollment.findAll({
        where: { student_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } },
      }),
    };
  }

  async createAttendance(req) {
    const { student_id, org_unit_id, academic_session_id, class_id, section_id, attendance_date, status, remarks } = req.body;
    if (!["Present","Absent","Late","Leave"].includes(status)) throw this.error("Invalid attendance status");
    if (!req.organizationIds.includes(org_unit_id)) throw this.error("Organization unit outside scope", 403);
    const enrollment = await StudentEnrollment.findOne({ where: { student_id, org_unit_id, academic_session_id, class_id, section_id, status: "Active" } });
    if (!enrollment) throw this.error("Student enrollment and institute/class/section/session are inconsistent");
    const record = await Attendance.create({
      student_id, org_unit_id, academic_session_id, class_id, section_id, attendance_date, status,
      marked_by: req.user.id, remarks,
    });
    await this.audit(req, "ATTENDANCE_CREATED", "attendance", record.id, null, record.toJSON());
    return { statusCode: 201, body: { success: true, data: record } };
  }

  async listAttendance(req) {
    const where = { org_unit_id: { [Op.in]: req.organizationIds } };
    if (req.query.attendance_date) where.attendance_date = req.query.attendance_date;
    if (req.query.status) where.status = req.query.status;
    return this.paginate(req, Attendance, where);
  }

  async attendanceSummary(req) {
    const rows = await Attendance.findAll({
      where: { org_unit_id: { [Op.in]: req.organizationIds } },
      attributes: ["status", [sequelize.fn("COUNT", sequelize.col("id")), "count"]],
      group: ["status"],
    });
    return { success: true, data: rows };
  }

  attendanceByStudent(req) {
    return Attendance.findAll({ where: { student_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } }, order: [["attendance_date","DESC"]] }).then((data) => ({ success: true, data }));
  }
  attendanceByClass(req) {
    return Attendance.findAll({ where: { class_id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } }, order: [["attendance_date","DESC"]] }).then((data) => ({ success: true, data }));
  }
  attendanceByDate(req) {
    return Attendance.findAll({ where: { attendance_date: req.params.date, org_unit_id: { [Op.in]: req.organizationIds } } }).then((data) => ({ success: true, data }));
  }

  async getAttendance(req) {
    const record = await Attendance.findOne({ where: { id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } } });
    if (!record) throw this.error("Attendance record not found", 404);
    return { success: true, data: record };
  }

  async updateAttendance(req) {
    const record = await Attendance.findOne({ where: { id: req.params.id, org_unit_id: { [Op.in]: req.organizationIds } } });
    if (!record) throw this.error("Attendance record not found", 404);
    if (req.body.status && !["Present","Absent","Late","Leave"].includes(req.body.status)) throw this.error("Invalid attendance status");
    const oldValues = record.toJSON();
    await record.update({ status: req.body.status ?? record.status, remarks: req.body.remarks ?? record.remarks, marked_by: req.user.id, updated_at: new Date() });
    await this.audit(req, "ATTENDANCE_UPDATED", "attendance", record.id, oldValues, record.toJSON());
    return { success: true, data: record };
  }

  async dashboardReport(req) {
    const [activeStudents, attendanceRecords, teacherAssignments] = await Promise.all([
      StudentEnrollment.count({ where: { org_unit_id: { [Op.in]: req.organizationIds }, status: "Active" } }),
      Attendance.count({ where: { org_unit_id: { [Op.in]: req.organizationIds } } }),
      TeacherAssignment.count({ where: { org_unit_id: { [Op.in]: req.organizationIds } } }),
    ]);
    return { success: true, data: { activeStudents, attendanceRecords, teacherAssignments } };
  }

  async attendanceReport(req) {
    return { success: true, data: await Attendance.findAll({ where: { org_unit_id: { [Op.in]: req.organizationIds } }, order: [["attendance_date","DESC"]] }) };
  }
  async studentAttendanceReport(req) {
    const where = { org_unit_id: { [Op.in]: req.organizationIds }, ...(req.query.student_id ? { student_id: req.query.student_id } : {}) };
    return { success: true, data: await Attendance.findAll({ where }) };
  }
  async teacherAttendanceReport(req) {
    const where = { org_unit_id: { [Op.in]: req.organizationIds } };
    if (req.query.teacher_id) where.marked_by = req.query.teacher_id;
    return { success: true, data: await Attendance.findAll({ where }) };
  }
  async instituteSummary(req) { return { success: true, data: await OrgUnit.findAll({ where: { id: { [Op.in]: req.organizationIds }, type: "INSTITUTE" }, raw: true }) }; }
  async districtSummary(req) { return { success: true, data: await OrgUnit.findAll({ where: { id: { [Op.in]: req.organizationIds }, type: "DISTRICT" }, raw: true }) }; }
  async circleSummary(req) { return { success: true, data: await OrgUnit.findAll({ where: { id: { [Op.in]: req.organizationIds }, type: "CIRCLE" }, raw: true }) }; }

  async exportReport(req) {
    const records = await Attendance.findAll({ where: { org_unit_id: { [Op.in]: req.organizationIds } }, order: [["attendance_date","ASC"]], raw: true });
    const columns = ["student_id","org_unit_id","attendance_date","status","marked_by"];
    const csv = [columns.join(","), ...records.map((row) => columns.map((column) => JSON.stringify(row[column] ?? "")).join(","))].join("\n");
    return { download: csv };
  }
}
