import { Op } from "sequelize";
import { sequelize, AuditLog, OrgUnit, Permission, Role, RolePermission, User, UserRole } from "../libs/sequelize.js";
import { normalizeId } from "../utils/ids.js";

const error = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

export class RoleService {
  async listRoles() {
    return Role.findAll({ order: [["level", "ASC"]], raw: true });
  }

  async listAssignableRoles(req) {
    if (req.user.roles.includes("Super Super Admin")) {
      return Role.findAll({ where: { name: { [Op.ne]: "Super Super Admin" } }, order: [["level", "ASC"]], raw: true });
    }
    const [rows] = await sequelize.query(
      `SELECT MIN(r.level) AS level FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       JOIN role_permissions rp ON rp.role_id = r.id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE ur.user_id = :userId AND p.code = 'users.create'`,
      { replacements: { userId: req.user.id } }
    );
    if (rows[0].level === null) return [];
    return Role.findAll({ where: { level: { [Op.gt]: rows[0].level } }, order: [["level", "ASC"]], raw: true });
  }

  async listPermissions() {
    return Permission.findAll({ order: [["code", "ASC"]], raw: true });
  }

  async rolePermissions(req) {
    const role = await Role.findByPk(req.params.id);
    if (!role) throw error("Role not found", 404);
    return RolePermission.findAll({ where: { role_id: role.id }, attributes: ["permission_id"], raw: true });
  }

  async updatePermissions(req) {
    const values = req.body?.permission_ids;
    const ids = Array.isArray(values) ? values.map(normalizeId) : null;
    if (!ids || ids.some((id) => !id) || new Set(ids).size !== ids.length) {
      throw error("permission_ids must be an array of unique permission IDs");
    }
    const role = await Role.findByPk(req.params.id);
    if (!role) throw error("Role not found", 404);
    if (role.name === "Super Super Admin") throw error("The protected role bypasses permission checks", 403);
    const count = await Permission.count({ where: { id: { [Op.in]: ids } } });
    if (count !== ids.length) throw error("One or more permissions do not exist");
    await sequelize.transaction(async (transaction) => {
      const old = await RolePermission.findAll({ where: { role_id: role.id }, raw: true, transaction });
      await RolePermission.destroy({ where: { role_id: role.id }, transaction });
      await RolePermission.bulkCreate(ids.map((permissionId) => ({ role_id: role.id, permission_id: permissionId })), { transaction });
      await AuditLog.create({
        user_id: req.user.id, action: "ROLE_PERMISSIONS_UPDATED", entity_type: "role", entity_id: role.id,
        old_values: old, new_values: { permission_ids: ids }, ip_address: req.ip,
      }, { transaction });
    });
    return { role_id: role.id, permission_ids: ids };
  }

  async userRoles(req) {
    const user = await User.findByPk(req.params.id, { attributes: ["id"] });
    if (!user) throw error("User not found", 404);
    return UserRole.findAll({ where: { user_id: user.id }, raw: true });
  }

  async updateUserRoles(req) {
    const input = req.body?.assignments;
    if (!Array.isArray(input) || !input.length || input.some((item) =>
      !item || !normalizeId(item.role_id) ||
      (item.org_unit_id !== null && !normalizeId(item.org_unit_id))
    )) throw error("Provide role and organization assignments");
    const assignments = input.map((item) => ({ role_id: normalizeId(item.role_id), org_unit_id: item.org_unit_id === null ? null : normalizeId(item.org_unit_id) }));
    const keys = assignments.map((item) => `${item.role_id}:${item.org_unit_id || ""}`);
    if (new Set(keys).size !== keys.length) throw error("Duplicate role assignment");
    const user = await User.findByPk(req.params.id);
    if (!user) throw error("User not found", 404);
    if (user.is_protected_admin) throw error("The protected administrator cannot be reassigned", 403);

    for (const assignment of assignments) {
      const role = await Role.findByPk(assignment.role_id);
      if (!role || role.name === "Super Super Admin") throw error("Invalid or protected role");
      if (!assignment.org_unit_id && role.name !== "Organization") throw error("Organization unit is required for this role");
      if (assignment.org_unit_id && !await OrgUnit.findByPk(assignment.org_unit_id)) throw error("Organization unit not found");
    }
    await sequelize.transaction(async (transaction) => {
      const old = await UserRole.findAll({ where: { user_id: user.id }, raw: true, transaction });
      await UserRole.destroy({ where: { user_id: user.id }, transaction });
      await UserRole.bulkCreate(assignments.map((item) => ({ user_id: user.id, role_id: item.role_id, org_unit_id: item.org_unit_id })), { transaction });
      await AuditLog.create({
        user_id: req.user.id, action: "USER_ROLES_UPDATED", entity_type: "user", entity_id: user.id,
        old_values: old, new_values: { assignments }, ip_address: req.ip,
      }, { transaction });
    });
    return { user_id: user.id, assignments };
  }
}
