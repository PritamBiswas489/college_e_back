import { QueryTypes } from "sequelize";
import { sequelize, OrgUnit, UserRole } from "../libs/sequelize.js";

async function descendants(rootIds) {
  if (!rootIds.length) return [];
  const rows = await sequelize.query(
    `WITH RECURSIVE descendants AS (
       SELECT id FROM org_units WHERE id IN (:rootIds)
       UNION
       SELECT child.id FROM org_units child
       JOIN descendants parent ON child.parent_id = parent.id
     )
     SELECT id FROM descendants`,
    { replacements: { rootIds }, type: QueryTypes.SELECT }
  );
  return rows.map((row) => row.id);
}

export async function getAuthorizedOrgIds(user) {
  if (user.roles?.includes("Super Super Admin")) {
    const all = await OrgUnit.findAll({ attributes: ["id"], raw: true });
    return all.map((unit) => unit.id);
  }
  const assignments = await UserRole.findAll({
    where: { user_id: user.id },
    raw: true,
  });
  if (!assignments.length) return [];

  const roleNames = user.roles || [];
  if (roleNames.includes("Organization")) {
    const all = await OrgUnit.findAll({ attributes: ["id"], raw: true });
    return all.map((unit) => unit.id);
  }

  const rootIds = assignments
    .map((assignment) => assignment.org_unit_id)
    .filter(Boolean);

  return descendants(rootIds);
}

export async function getPermissionOrgIds(userId, permissionCode, allowedRoles) {
  const replacements = { userId, permissionCode };
  if (allowedRoles?.length) replacements.allowedRoles = allowedRoles;
  const assignments = await sequelize.query(
    `SELECT DISTINCT ur.org_unit_id, r.name AS role_name
     FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     JOIN role_permissions rp ON rp.role_id = r.id
     JOIN permissions p ON p.id = rp.permission_id
     WHERE ur.user_id = :userId AND p.code = :permissionCode
     ${allowedRoles?.length ? "AND r.name IN (:allowedRoles)" : ""}`,
    { replacements, type: QueryTypes.SELECT }
  );
  if (assignments.some((assignment) => assignment.role_name === "Organization")) {
    const all = await OrgUnit.findAll({ attributes: ["id"], raw: true });
    return all.map((unit) => unit.id);
  }
  return descendants(assignments.map((assignment) => assignment.org_unit_id).filter(Boolean));
}
