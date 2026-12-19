import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { RoleController } from "../../Controller/RoleController.js";
import { RoleService } from "../../Services/RoleService.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { authorizeRole } from "../../middlewares/authorizeRole.js";
import { organizationScope } from "../../middlewares/organizationScope.js";

export function createRoleRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new RoleController(new RoleService());
  router.use(authenticate, organizationScope);
  router.get("/roles/assignable", authorizePermission("users.create"), controller.listAssignableRoles);
  router.get("/roles", authorizePermission("roles.view"), controller.listRoles);
  router.get("/permissions", authorizePermission("permissions.view"), controller.listPermissions);
  router.get("/roles/:id/permissions", authorizePermission("permissions.view"), controller.rolePermissions);
  router.put("/roles/:id/permissions", authorizeRole("Super Super Admin"), controller.updatePermissions);
  router.get("/users/:id/roles", authorizeRole("Super Super Admin"), controller.userRoles);
  router.put("/users/:id/roles", authorizeRole("Super Super Admin"), controller.updateUserRoles);
  return router;
}
