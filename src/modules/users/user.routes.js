import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { UserResourceController } from "../../Controller/UserResourceController.js";
import { UserResourceService } from "../../Services/UserResourceService.js";
import { profileUpload } from "../../middlewares/profileUpload.js";

export function createUserRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new UserResourceController(new UserResourceService());
  router.use(authenticate, organizationScope);
  router.get("/users", authorizePermission("users.view"), controller.listUsers);
  router.post("/users", authorizePermission("users.create"), profileUpload.single("profilePicture"), controller.createUser);
  router.get("/users/:id", authorizePermission("users.view"), controller.getUser);
  router.put("/users/:id", authorizePermission("users.update"), profileUpload.single("profilePicture"), controller.updateUser);
  router.patch("/users/:id/status", authorizePermission("users.update"), controller.updateUserStatus);
  router.delete("/users/:id", authorizePermission("users.delete"), controller.deleteUser);
  return router;
}
