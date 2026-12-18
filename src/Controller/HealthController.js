import { sendSuccess } from "../helpers/response.js";

export class HealthController {
  static dependencies = ["healthService"];

  constructor(healthService) {
    this.healthService = healthService;
  }

  getHealth(req, res) {
    sendSuccess(res, this.healthService.getStatus());
  }
}
