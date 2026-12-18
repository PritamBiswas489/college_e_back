import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { AttendanceController } from "../../Controller/AttendanceController.js";
import { AttendanceService } from "../../Services/AttendanceService.js";

export function createAttendanceRoutes() {
  const router = Router();
  const controller = new AttendanceController(new AttendanceService());
  router.use(authenticate, organizationScope);
  router.post("/attendance", authorizePermission("attendance.create"), controller.createAttendance);
  router.get("/attendance", authorizePermission("attendance.view"), controller.listAttendance);
  router.get("/attendance/summary", authorizePermission("attendance.view"), controller.attendanceSummary);
  router.get("/attendance/student/:id", authorizePermission("attendance.view"), controller.attendanceByStudent);
  router.get("/attendance/class/:id", authorizePermission("attendance.view"), controller.attendanceByClass);
  router.get("/attendance/date/:date", authorizePermission("attendance.view"), controller.attendanceByDate);
  router.get("/attendance/:id", authorizePermission("attendance.view"), controller.getAttendance);
  router.put("/attendance/:id", authorizePermission("attendance.update"), controller.updateAttendance);
  return router;
}
