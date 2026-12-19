import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import cookieParser from "cookie-parser";
import { AuthController } from "../../Controller/AuthController.js";
import { AuthService } from "../../Services/AuthService.js";
import { authenticate } from "../../middlewares/authenticate.js";

export function createAuthRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new AuthController(new AuthService());

  router.use(cookieParser());
  router.post("/login", controller.login);
  router.post("/refresh-token", controller.refreshToken);
  router.post("/logout", authenticate, controller.logout);
  router.post("/logout-all", authenticate, controller.logoutAll);
  router.get("/me", authenticate, controller.me);
  router.post("/change-password", authenticate, controller.changePassword);
  router.post("/forgot-password", controller.forgotPassword);
  router.post("/reset-password", controller.resetPassword);
  router.get("/sessions", authenticate, controller.sessions);
  router.delete("/sessions/:id", authenticate, controller.revokeSession);

  return router;
}
