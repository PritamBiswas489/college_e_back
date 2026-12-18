import { Op, QueryTypes } from "sequelize";
import { sequelize, OrgUnit, UserRole } from "../libs/sequelize.js";

export async function getAuthorizedOrgIds(user) {
  const assignments = await UserRole.findAll({
    where: { user_id: user.id },
    raw: true,
  });
  if (!assignments.length) return [];

  const roleNames = user.roles || [];
  if (roleNames.includes("Super Super Admin") || roleNames.includes("Organization")) {
    const all = await OrgUnit.findAll({ attributes: ["id"], raw: true });
    return all.map((unit) => unit.id);
  }

  const rootIds = assignments
    .map((assignment) => assignment.org_unit_id)
    .filter(Boolean);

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
