import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { StudentController } from "../../Controller/StudentController.js";
import { StudentService } from "../../Services/StudentService.js";

export function createStudentRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new StudentController(new StudentService());
  router.use(authenticate, organizationScope);
  router.get("/students", authorizePermission("students.view"), controller.listStudents);
  router.post("/students", authorizePermission("students.create"), controller.createStudent);
  router.get("/students/:id", authorizePermission("students.view"), controller.getStudent);
  router.put("/students/:id", authorizePermission("students.update"), controller.updateStudent);
  router.patch("/students/:id/status", authorizePermission("students.update"), controller.updateStudentStatus);
  router.post("/students/:id/enroll", authorizePermission("students.update"), controller.enrollStudent);
  router.get("/students/:id/enrollments", authorizePermission("students.view"), controller.listEnrollments);
  return router;
}
