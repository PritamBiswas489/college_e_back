export class RoleController {
  constructor(service) {
    for (const method of ["listRoles", "listAssignableRoles", "listPermissions", "rolePermissions", "updatePermissions", "userRoles", "updateUserRoles"]) {
      this[method] = async (req, res, next) => {
        try {
          res.json({ success: true, data: await service[method](req) });
        } catch (error) {
          if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
          next(error);
        }
      };
    }
  }
}
