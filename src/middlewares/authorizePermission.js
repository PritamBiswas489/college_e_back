import { sequelize } from "../libs/sequelize.js";

export function authorizePermission(permissionCode) {
  return async (req, res, next) => {
    try {
      if (req.user.roles?.includes("Super Super Admin")) return next();
      const [rows] = await sequelize.query(
        `SELECT DISTINCT p.code
         FROM user_roles ur
         JOIN role_permissions rp ON rp.role_id = ur.role_id
         JOIN permissions p ON p.id = rp.permission_id
         WHERE ur.user_id = :userId`,
        { replacements: { userId: req.user.id } }
      );
      if (!rows.some((row) => row.code === permissionCode)) {
        return res.status(403).json({ success: false, message: "Forbidden: insufficient permission" });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
