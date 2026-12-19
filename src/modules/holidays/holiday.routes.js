import { validateIdParam } from "../../utils/ids.js";
import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { organizationScope } from "../../middlewares/organizationScope.js";
import { authorizePermission } from "../../middlewares/authorizePermission.js";
import { HolidayController } from "../../Controller/HolidayController.js";
import { HolidayService } from "../../Services/HolidayService.js";

export function createHolidayRoutes() {
  const router = Router();
  router.param("id", validateIdParam);
  const controller = new HolidayController(new HolidayService());
  router.use(authenticate, organizationScope);
  router.get("/holidays", authorizePermission("holidays.view"), controller.listHolidays);
  router.post("/holidays", authorizePermission("holidays.create"), controller.createHoliday);
  router.put("/holidays/:id", authorizePermission("holidays.update"), controller.updateHoliday);
  router.delete("/holidays/:id", authorizePermission("holidays.delete"), controller.deleteHoliday);
  return router;
}
