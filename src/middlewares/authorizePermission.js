import { getPermissionOrgIds } from "../services/organizationScope.js";

export function authorizePermission(permissionCode) {
  return async (req, res, next) => {
    try {
      if (req.user.roles?.includes("Super Super Admin")) return next();
      const ids = await getPermissionOrgIds(req.user.id, permissionCode, req.requiredRoles);
      if (!ids.length) {
        return res.status(403).json({ success: false, message: "Forbidden: insufficient permission" });
      }
      req.organizationIds = ids;
      next();
    } catch (error) {
      next(error);
    }
  };
}
