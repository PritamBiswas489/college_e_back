import { getAuthorizedOrgIds } from "../services/organizationScope.js";

export async function organizationScope(req, res, next) {
  try {
    req.organizationIds = await getAuthorizedOrgIds(req.user);
    if (!req.organizationIds.length && !req.user.roles?.includes("Super Super Admin")) {
      return res.status(403).json({ success: false, message: "Forbidden: no organization scope" });
    }
    next();
  } catch (error) {
    next(error);
  }
}
