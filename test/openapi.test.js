import test from "node:test";
import assert from "node:assert/strict";
import { createOpenApiDocument } from "../src/libs/openApi.js";
import { createAuthRoutes } from "../src/modules/auth/auth.routes.js";
import { createOrganizationRoutes } from "../src/modules/organization/organization.routes.js";
import { createUserRoutes } from "../src/modules/users/user.routes.js";
import { createAcademicRoutes } from "../src/modules/academic/academic.routes.js";
import { createStudentRoutes } from "../src/modules/students/student.routes.js";
import { createAttendanceRoutes } from "../src/modules/attendance/attendance.routes.js";
import { createHolidayRoutes } from "../src/modules/holidays/holiday.routes.js";
import { createReportRoutes } from "../src/modules/reports/report.routes.js";
import { createRoleRoutes } from "../src/modules/roles/role.routes.js";

test("OpenAPI documents every registered API method and path", () => {
  const document = createOpenApiDocument();
  const factories = [
    [createAuthRoutes, "/api/v1/auth"], [createOrganizationRoutes, "/api/v1"],
    [createUserRoutes, "/api/v1"], [createAcademicRoutes, "/api/v1"],
    [createStudentRoutes, "/api/v1"], [createAttendanceRoutes, "/api/v1"],
    [createHolidayRoutes, "/api/v1"], [createReportRoutes, "/api/v1"],
    [createRoleRoutes, "/api/v1"],
  ];
  for (const [factory, prefix] of factories) {
    for (const layer of factory().stack) {
      if (!layer.route) continue;
      const path = `${prefix}${layer.route.path}`.replace(/:([a-zA-Z0-9_]+)/g, "{$1}");
      for (const method of Object.keys(layer.route.methods)) {
        assert.ok(document.paths[path]?.[method], `Missing ${method.toUpperCase()} ${path}`);
      }
    }
  }
  assert.equal(document.components.securitySchemes.BearerAuth.scheme, "bearer");
  assert.equal(document.components.securitySchemes.RefreshToken.name, "X-Refresh-Token");
  assert.deepEqual(document.paths["/api/v1/auth/login"].post.security, []);
  assert.deepEqual(document.paths["/api/v1/auth/refresh-token"].post.security, [{ RefreshToken: [] }, {}]);
  assert.ok(document.paths["/api/v1/users"].post.requestBody.content["multipart/form-data"]);
  const classParameters = document.paths["/api/v1/classes"].get.parameters.map((parameter) => parameter.name);
  assert.ok(classParameters.includes("org_unit_id"));
  assert.ok(classParameters.includes("academic_session_id"));
  assert.ok(document.paths["/api/v1/subjects"].get.parameters.some((parameter) => parameter.name === "org_unit_id"));
  const sectionParameters = document.paths["/api/v1/sections"].get.parameters.map((parameter) => parameter.name);
  assert.ok(sectionParameters.includes("org_unit_id"));
  assert.ok(sectionParameters.includes("class_id"));
  const assignmentParameters = document.paths["/api/v1/teacher-assignments"].get.parameters.map((parameter) => parameter.name);
  for (const name of ["org_unit_id", "class_id", "section_id", "subject_id", "teacher_search"]) {
    assert.ok(assignmentParameters.includes(name));
  }
    assert.ok(document.paths["/api/v1/academic-staff"].get.parameters.some((parameter) => parameter.name === "org_unit_id"));
});
