import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { AcademicController } from "../../Controller/AcademicController.js";
import { AcademicService } from "../../Services/AcademicService.js";

export function createAcademicRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new AcademicController(new AcademicService());
  router.use(authenticate, organizationScope);
  router.get("/academic-organizations", authorizePermission("academic.view"), controller.listAcademicOrganizations);
  router.get("/academic-staff", authorizePermission("academic.view"), controller.listAcademicStaff);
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
  return router;
}
