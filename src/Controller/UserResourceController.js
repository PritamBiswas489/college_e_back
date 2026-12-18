import { ResourceController } from "./ResourceController.js";

export class UserResourceController extends ResourceController {
  constructor(userService) {
    super(userService);
  }
}
