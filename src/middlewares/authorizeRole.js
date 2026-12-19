export function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user?.roles?.some((role) => role === "Super Super Admin" || allowedRoles.includes(role))) {
      return res.status(403).json({ success: false, message: "Forbidden: insufficient role" });
    }
    req.requiredRoles = allowedRoles;
    next();
  };
}
