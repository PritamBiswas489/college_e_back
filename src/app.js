import express from "express";
import swaggerUi from "swagger-ui-express";
import { Config } from "./config/Config.js";
import { createContainer } from "./container/bootstrap.js";
import { sendError } from "./helpers/response.js";
import { createOpenApiDocument } from "./libs/openApi.js";
import { createRoutes } from "./routes/index.js";
import helmet from "helmet";
import cors from "cors";
import { Environment } from "./config/environment.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeBodyIds } from "./utils/ids.js";

export function createApp() {
  const app = express();
  const container = createContainer();

  app.use(helmet());
  app.use(cors((req, callback) => {
    const origin = req.get("Origin");
    const host = req.get("Host");
    const sameOrigin = host && origin === `${req.protocol}://${host}`;
    if (!origin || sameOrigin || Environment.corsOrigins.includes(origin)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(new Error("CORS origin not allowed"));
  }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(normalizeBodyIds);
  const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
  app.use("/uploads", express.static(path.resolve(currentDirectory, "..", "uploads")));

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
    if (error?.name === "SequelizeUniqueConstraintError") {
      return sendError(res, "A record with this value already exists", 409);
    }
    if (error?.name === "SequelizeForeignKeyConstraintError") {
      return sendError(res, "Referenced record does not exist", 400);
    }
    if (error?.message === "CORS origin not allowed") {
      return sendError(res, "CORS origin not allowed", 403);
    }
    if (error?.statusCode === 400) {
      return sendError(res, error.message, 400);
    }
    sendError(res, "Internal server error");
  });

  return app;
}
