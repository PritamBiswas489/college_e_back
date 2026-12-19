import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizeRole } from "../../middlewares/authorizeRole.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { OrganizationController } from "../../Controller/OrganizationController.js";
import { OrganizationService } from "../../Services/OrganizationService.js";

export function createOrganizationRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new OrganizationController(new OrganizationService());
  router.use(authenticate, organizationScope);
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
  return router;
}
