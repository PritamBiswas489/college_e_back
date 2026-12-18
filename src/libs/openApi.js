import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";
import { createApiDocumentation } from "./apiDocumentation.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

function apiGlob(...segments) {
  return path.join(currentDirectory, "..", ...segments).replaceAll("\\", "/");
}

export function createOpenApiDocument() {
  return swaggerJsdoc({
    definition: {
      ...createApiDocumentation(),
      openapi: "3.0.3",
      info: {
        title: "backCollegeEAttendance API",
        version: "1.0.0",
        description: "OpenAPI documentation for the College E-Attendance backend.",
      },
      servers: [
        {
          url: "/",
          description: "Current server",
        },
      ],
    },
    apis: [
      apiGlob("**", "*.routes.js"),
      apiGlob("routes", "index.js"),
    ],
  });
}
