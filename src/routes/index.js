import { Router } from "express";
import { sendSuccess } from "../helpers/response.js";
import { createHealthRoutes } from "../modules/health/health.routes.js";
import { createAuthRoutes } from "../modules/auth/auth.routes.js";
import { createOrganizationRoutes } from "../modules/organization/organization.routes.js";
import { createUserRoutes } from "../modules/users/user.routes.js";
import { createAcademicRoutes } from "../modules/academic/academic.routes.js";
import { createStudentRoutes } from "../modules/students/student.routes.js";
import { createAttendanceRoutes } from "../modules/attendance/attendance.routes.js";
import { createHolidayRoutes } from "../modules/holidays/holiday.routes.js";
import { createReportRoutes } from "../modules/reports/report.routes.js";
import { createRoleRoutes } from "../modules/roles/role.routes.js";

export function createRoutes(container) {
  const router = Router();

  router.use("/health", createHealthRoutes(container));
  router.use("/api/v1/auth", createAuthRoutes());
  router.use("/api/v1", createOrganizationRoutes());
  router.use("/api/v1", createUserRoutes());
  router.use("/api/v1", createRoleRoutes());
  router.use("/api/v1", createAcademicRoutes());
  router.use("/api/v1", createStudentRoutes());
  router.use("/api/v1", createAttendanceRoutes());
  router.use("/api/v1", createHolidayRoutes());
  router.use("/api/v1", createReportRoutes());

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
