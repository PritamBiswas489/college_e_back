import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizeRole } from "../../middlewares/authorizeRole.js";
import { ResourceController } from "../../Controller/ResourceController.js";
import { ResourceService } from "../../Services/ResourceService.js";

export function createResourceRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new ResourceController(new ResourceService());

  router.use(authenticate);
  router.use(organizationScope);

  router.post("/districts", authorizeRole("Organization"), authorizePermission("districts.create"), controller.createDistrict);
  router.get("/districts", authorizePermission("districts.view"), controller.listDistricts);
  router.get("/districts/:id", authorizePermission("districts.view"), controller.getDistrict);
  router.put("/districts/:id", authorizeRole("Organization"), authorizePermission("districts.update"), controller.updateDistrict);

  router.post("/circles", authorizeRole("District Admin", "Organization"), authorizePermission("circles.create"), controller.createCircle);
  router.get("/circles", authorizePermission("circles.view"), controller.listCircles);
  router.put("/circles/:id", authorizePermission("circles.update"), controller.updateCircle);

  router.post("/institutes", authorizeRole("Circle Admin", "District Admin", "Organization"), authorizePermission("institutes.create"), controller.createInstitute);
  router.get("/institutes", authorizePermission("institutes.view"), controller.listInstitutes);
  router.put("/institutes/:id", authorizePermission("institutes.update"), controller.updateInstitute);

  router.get("/users", authorizePermission("users.view"), controller.listUsers);
  router.post("/users", authorizePermission("users.create"), controller.createUser);
  router.get("/users/:id", authorizePermission("users.view"), controller.getUser);
  router.put("/users/:id", authorizePermission("users.update"), controller.updateUser);
  router.patch("/users/:id/status", authorizePermission("users.update"), controller.updateUserStatus);
  router.delete("/users/:id", authorizePermission("users.delete"), controller.deleteUser);

  router.get("/academic-sessions", authorizePermission("academic.view"), controller.listAcademicSessions);
  router.post("/academic-sessions", authorizePermission("academic.create"), controller.createAcademicSession);
  router.put("/academic-sessions/:id", authorizePermission("academic.update"), controller.updateAcademicSession);
  router.delete("/academic-sessions/:id", authorizePermission("academic.delete"), controller.deleteAcademicSession);

  router.get("/classes", authorizePermission("academic.view"), controller.listClasses);
  router.post("/classes", authorizePermission("academic.create"), controller.createClass);
  router.put("/classes/:id", authorizePermission("academic.update"), controller.updateClass);
  router.delete("/classes/:id", authorizePermission("academic.delete"), controller.deleteClass);

  router.get("/sections", authorizePermission("academic.view"), controller.listSections);
  router.post("/sections", authorizePermission("academic.create"), controller.createSection);
  router.put("/sections/:id", authorizePermission("academic.update"), controller.updateSection);
  router.delete("/sections/:id", authorizePermission("academic.delete"), controller.deleteSection);

  router.get("/subjects", authorizePermission("academic.view"), controller.listSubjects);
  router.post("/subjects", authorizePermission("academic.create"), controller.createSubject);
  router.put("/subjects/:id", authorizePermission("academic.update"), controller.updateSubject);
  router.delete("/subjects/:id", authorizePermission("academic.delete"), controller.deleteSubject);

  router.get("/teacher-assignments", authorizePermission("academic.view"), controller.listTeacherAssignments);
  router.post("/teacher-assignments", authorizePermission("academic.create"), controller.createTeacherAssignment);
  router.put("/teacher-assignments/:id", authorizePermission("academic.update"), controller.updateTeacherAssignment);
  router.delete("/teacher-assignments/:id", authorizePermission("academic.delete"), controller.deleteTeacherAssignment);

  router.get("/students", authorizePermission("students.view"), controller.listStudents);
  router.post("/students", authorizePermission("students.create"), controller.createStudent);
  router.get("/students/:id", authorizePermission("students.view"), controller.getStudent);
  router.put("/students/:id", authorizePermission("students.update"), controller.updateStudent);
  router.patch("/students/:id/status", authorizePermission("students.update"), controller.updateStudentStatus);
  router.post("/students/:id/enroll", authorizePermission("students.update"), controller.enrollStudent);
  router.get("/students/:id/enrollments", authorizePermission("students.view"), controller.listEnrollments);

  router.post("/attendance", authorizePermission("attendance.create"), controller.createAttendance);
  router.get("/attendance", authorizePermission("attendance.view"), controller.listAttendance);
  router.get("/attendance/summary", authorizePermission("attendance.view"), controller.attendanceSummary);
  router.get("/attendance/student/:id", authorizePermission("attendance.view"), controller.attendanceByStudent);
  router.get("/attendance/class/:id", authorizePermission("attendance.view"), controller.attendanceByClass);
  router.get("/attendance/date/:date", authorizePermission("attendance.view"), controller.attendanceByDate);
  router.get("/attendance/:id", authorizePermission("attendance.view"), controller.getAttendance);
  router.put("/attendance/:id", authorizePermission("attendance.update"), controller.updateAttendance);

  router.get("/holidays", authorizePermission("holidays.view"), controller.listHolidays);
  router.post("/holidays", authorizePermission("holidays.create"), controller.createHoliday);
  router.put("/holidays/:id", authorizePermission("holidays.update"), controller.updateHoliday);
  router.delete("/holidays/:id", authorizePermission("holidays.delete"), controller.deleteHoliday);

  router.get("/reports/dashboard", authorizePermission("reports.view"), controller.dashboardReport);
  router.get("/reports/attendance", authorizePermission("reports.view"), controller.attendanceReport);
  router.get("/reports/student-attendance", authorizePermission("reports.view"), controller.studentAttendanceReport);
  router.get("/reports/teacher-attendance", authorizePermission("reports.view"), controller.teacherAttendanceReport);
  router.get("/reports/institute-summary", authorizePermission("reports.view"), controller.instituteSummary);
  router.get("/reports/district-summary", authorizePermission("reports.view"), controller.districtSummary);
  router.get("/reports/circle-summary", authorizePermission("reports.view"), controller.circleSummary);
  router.get("/reports/export", authorizePermission("reports.export"), controller.exportReport);

  return router;
}
