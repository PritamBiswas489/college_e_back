import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { ReportController } from "../../Controller/ReportController.js";
import { ReportService } from "../../Services/ReportService.js";

export function createReportRoutes() {
  const router = Router();
  const controller = new ReportController(new ReportService());
  router.use(authenticate, organizationScope);
  router.get("/reports/dashboard", authorizePermission("reports.view"), controller.dashboardReport);
  router.get("/reports/attendance", authorizePermission("reports.view"), controller.attendanceReport);
  router.get("/reports/student-attendance", authorizePermission("reports.view"), controller.studentAttendanceReport);
  router.get("/reports/teacher-attendance", authorizePermission("reports.view"), controller.teacherAttendanceReport);
  router.get("/reports/student-attendance-count", authorizePermission("reports.view"), controller.studentAttendanceCount);
  router.get("/reports/teacher-attendance-count", authorizePermission("reports.view"), controller.teacherAttendanceCount);
  router.get("/reports/institute-summary", authorizePermission("reports.view"), controller.instituteSummary);
  router.get("/reports/district-summary", authorizePermission("reports.view"), controller.districtSummary);
  router.get("/reports/circle-summary", authorizePermission("reports.view"), controller.circleSummary);
  router.get("/reports/export", authorizePermission("reports.export"), controller.exportReport);
  return router;
}
