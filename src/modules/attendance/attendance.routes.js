import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { AttendanceController } from "../../Controller/AttendanceController.js";
import { AttendanceService } from "../../Services/AttendanceService.js";
import { StaffAttendanceController } from "../../Controller/StaffAttendanceController.js";
import { StaffAttendanceService } from "../../Services/StaffAttendanceService.js";

export function createAttendanceRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new AttendanceController(new AttendanceService());
  const staffController = new StaffAttendanceController(new StaffAttendanceService());
  router.use(authenticate, organizationScope);
  router.get("/staff-attendance/institutes", staffController.listInstitutes);
  router.post("/staff-attendance", staffController.create);
  router.post("/attendance", authorizePermission("attendance.create"), controller.createAttendance);
  router.post("/attendance/bulk", authorizePermission("attendance.create"), controller.createBulkAttendance);
  router.get("/attendance/sheet", authorizePermission("attendance.view"), controller.getAttendanceSheet);
  router.post("/attendance/mark", authorizePermission("attendance.create"), controller.markAttendance);
  router.get("/attendance", authorizePermission("attendance.view"), controller.listAttendance);
  router.get("/attendance/summary", authorizePermission("attendance.view"), controller.attendanceSummary);
  router.get("/attendance/student/:id", authorizePermission("attendance.view"), controller.attendanceByStudent);
  router.get("/attendance/class/:id", authorizePermission("attendance.view"), controller.attendanceByClass);
  router.get("/attendance/date/:date", authorizePermission("attendance.view"), controller.attendanceByDate);
  router.get("/attendance/:id", authorizePermission("attendance.view"), controller.getAttendance);
  router.put("/attendance/:id", authorizePermission("attendance.update"), controller.updateAttendance);
  return router;
}
