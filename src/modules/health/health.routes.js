import { Router } from "express";
import { HealthController } from "../../Controller/HealthController.js";

export function createHealthRoutes(container) {
  const router = Router();
  const controller = container.resolveClass(HealthController);

  /**
   * @openapi
   * /health:
   *   get:
   *     summary: Get service health
   *     tags: [Health]
   *     responses:
   *       200:
   *         description: The service is healthy
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 status:
   *                   type: string
   *                   example: ok
   *                 application:
   *                   type: string
   *                   example: backCollegeEAttendance
   */
  router.get("/", (req, res) => controller.getHealth(req, res));
  return router;
}
