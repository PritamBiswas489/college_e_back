import express from "express";
import swaggerUi from "swagger-ui-express";
import { Config } from "./config/Config.js";
import { createContainer } from "./container/bootstrap.js";
import { sendError } from "./helpers/response.js";
import { createOpenApiDocument } from "./libs/openApi.js";
import { createRoutes } from "./routes/index.js";

export function createApp() {
  const app = express();
  const container = createContainer();

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  if (Config.swagger.enabled) {
    const openApiDocument = createOpenApiDocument();
    app.use(Config.swagger.path, swaggerUi.serve, swaggerUi.setup(openApiDocument));
    app.get(`${Config.swagger.path}.json`, (req, res) => res.status(200).json(openApiDocument));
  }

  app.use("/", createRoutes(container));

  app.use((req, res) => {
    sendError(res, "Not found", 404);
  });

  app.use((error, req, res, next) => {
    console.error(error);
    sendError(res, "Internal server error");
  });

  return app;
}
