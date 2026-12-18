import { Container } from "./Container.js";
import { HealthService } from "../Services/HealthService.js";

export function createContainer() {
  return new Container()
    .register("healthService", HealthService);
}
