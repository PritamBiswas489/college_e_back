import { Router } from "express";
import { sendSuccess } from "../helpers/response.js";
import { createHealthRoutes } from "../modules/health/health.routes.js";

export function createRoutes(container) {
  const router = Router();

  router.use("/health", createHealthRoutes(container));

  /**
   * @openapi
   * /:
   *   get:
   *     summary: Get API information
   *     tags: [General]
   *     responses:
   *       200:
   *         description: API information
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 application:
   *                   type: string
   *                   example: backCollegeEAttendance
   *                 health:
   *                   type: string
   *                   example: /health
   */
  router.get("/", (req, res) => {
    sendSuccess(res, {
      application: "backCollegeEAttendance",
      health: "/health",
    });
  });

  return router;
}
