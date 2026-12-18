const uuid = { type: "string", format: "uuid" };
const text = { type: "string" };
const date = { type: "string", format: "date" };
const active = { type: "boolean" };
const object = (properties, required = []) => ({ type: "object", properties, ...(required.length ? { required } : {}) });
const schemaRef = (name) => ({ $ref: `#/components/schemas/${name}` });

const schemas = {
  Login: object({ email: { type: "string", format: "email" }, password: { type: "string", format: "password" } }, ["email", "password"]),
  TokenPair: object({
    accessToken: text, refreshToken: text, expiresIn: { type: "integer" },
    roles: { type: "array", items: text }, mustChangePassword: active,
  }),
  ChangePassword: object({ currentPassword: { type: "string", format: "password" }, newPassword: { type: "string", format: "password", minLength: 8 } }, ["currentPassword", "newPassword"]),
  ResetPassword: object({ token: text, newPassword: { type: "string", format: "password", minLength: 8 } }, ["token", "newPassword"]),
  Organization: object({ name: text, code: text, parent_id: uuid, address: text, active }),
  Profile: object({ employee_code: text, designation: text, gender: text, date_of_birth: date, address: text }),
  User: object({
    full_name: text, email: { type: "string", format: "email" }, mobile: text,
    password: { type: "string", format: "password" }, role_id: uuid, org_unit_id: uuid,
    active, profile: schemaRef("Profile"),
  }),
  UserMultipart: object({
    full_name: text, email: { type: "string", format: "email" }, mobile: text,
    password: { type: "string", format: "password" }, role_id: uuid, org_unit_id: uuid,
    active: { type: "string", enum: ["true", "false"] },
    profile: { type: "string", description: "JSON-encoded profile object." },
    profilePicture: { type: "string", format: "binary", description: "JPEG, PNG or WebP, up to 5 MB." },
    employee_code: text, designation: text, gender: text, date_of_birth: date, address: text,
  }),
  Status: object({ active }, ["active"]),
  AcademicSession: object({ name: text, start_date: date, end_date: date, active }),
  Class: object({ academic_session_id: uuid, org_unit_id: uuid, name: text, level: { type: "integer", minimum: 1, maximum: 12 }, active }),
  Section: object({ class_id: uuid, name: text, room: text, active }),
  Subject: object({ org_unit_id: uuid, name: text, code: text, active }),
  TeacherAssignment: object({ teacher_id: uuid, academic_session_id: uuid, org_unit_id: uuid, class_id: uuid, section_id: uuid, subject_id: uuid }),
  Student: object({ admission_number: text, full_name: text, date_of_birth: date, gender: text, guardian_name: text, guardian_mobile: text, address: text, active }),
  Enrollment: object({ academic_session_id: uuid, org_unit_id: uuid, class_id: uuid, section_id: uuid, roll_number: text, status: text }),
  Attendance: object({
    student_id: uuid, org_unit_id: uuid, academic_session_id: uuid, class_id: uuid, section_id: uuid,
    attendance_date: date, status: { type: "string", enum: ["Present", "Absent", "Late", "Leave"] }, remarks: text,
  }),
  AttendanceUpdate: object({ status: { type: "string", enum: ["Present", "Absent", "Late", "Leave"] }, remarks: text }),
  Holiday: object({ org_unit_id: uuid, name: text, holiday_date: date, recurring: active }),
};

const pagination = [
  { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
];
const search = { name: "search", in: "query", schema: text };
const query = (name, valueSchema = text) => ({ name, in: "query", schema: valueSchema });
const jsonBody = (schema, required = true) => ({
  required,
  content: { "application/json": { schema: typeof schema === "string" ? schemaRef(schema) : schema } },
});
const userBody = {
  required: true,
  content: {
    "application/json": { schema: schemaRef("User") },
    "multipart/form-data": { schema: schemaRef("UserMultipart") },
  },
};

export function createApiDocumentation() {
  const paths = {};
  function add(method, path, tag, summary, options = {}) {
    const parameters = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => ({
      name: match[1], in: "path", required: true,
      schema: match[1] === "date" ? date : uuid,
    }));
    parameters.push(...(options.parameters || []));
    const operation = {
      tags: [tag],
      summary,
      ...(options.description ? { description: options.description } : {}),
      ...(parameters.length ? { parameters } : {}),
      ...(options.body ? { requestBody: options.body } : {}),
      ...(options.security ? { security: options.security } : {}),
      responses: options.responses || {
        [method === "post" && options.created ? "201" : "200"]: { description: "Successful response" },
        "400": { description: "Invalid request" },
        "401": { description: "Invalid or missing authentication" },
        "403": { description: "Insufficient permission or scope" },
      },
    };
    (paths[`/api/v1${path}`] ||= {})[method] = operation;
  }

  const tokenResponse = {
    "200": { description: "Token pair", content: { "application/json": { schema: object({ success: active, message: text, data: schemaRef("TokenPair") }) } } },
    "401": { description: "Invalid credentials or token" },
  };
  add("post", "/auth/login", "Authentication", "Sign in", {
    security: [], body: jsonBody("Login"), responses: tokenResponse,
    description: "Copy the access token into BearerAuth and the refresh token into RefreshToken using Authorize.",
  });
  add("post", "/auth/refresh-token", "Authentication", "Rotate refresh token", {
    security: [{ RefreshToken: [] }, {}],
    body: jsonBody(object({ refreshToken: text }), false),
    description: "Send the raw refresh token in X-Refresh-Token. Existing JSON-body and cookie clients remain supported.",
    responses: tokenResponse,
  });
  add("post", "/auth/logout", "Authentication", "Revoke the current session");
  add("post", "/auth/logout-all", "Authentication", "Revoke all sessions");
  add("get", "/auth/me", "Authentication", "Get current user and profile");
  add("post", "/auth/change-password", "Authentication", "Change password", { body: jsonBody("ChangePassword") });
  add("post", "/auth/forgot-password", "Authentication", "Request password reset", {
    security: [], body: jsonBody(object({ email: { type: "string", format: "email" } })),
    description: "Currently returns an acknowledgement; reset email delivery is not implemented.",
  });
  add("post", "/auth/reset-password", "Authentication", "Reset password", { security: [], body: jsonBody("ResetPassword") });
  add("get", "/auth/sessions", "Authentication", "List active sessions");
  add("delete", "/auth/sessions/{id}", "Authentication", "Revoke a session");

  for (const [resource, tag] of [["districts", "Districts"], ["circles", "Circles"], ["institutes", "Institutes"]]) {
    add("get", `/${resource}`, tag, `List ${resource}`, { parameters: [...pagination, search] });
    add("post", `/${resource}`, tag, `Create ${resource.slice(0, -1)}`, { body: jsonBody("Organization"), created: true });
    add("put", `/${resource}/{id}`, tag, `Update ${resource.slice(0, -1)}`, { body: jsonBody("Organization") });
  }
  add("get", "/districts/{id}", "Districts", "Get district");
  add("get", "/users", "Users", "List users", { parameters: [...pagination, search] });
  add("post", "/users", "Users", "Create user", { body: userBody, created: true });
  add("get", "/users/{id}", "Users", "Get user");
  add("put", "/users/{id}", "Users", "Update user and profile", { body: userBody });
  add("patch", "/users/{id}/status", "Users", "Change user status", { body: jsonBody("Status") });
  add("delete", "/users/{id}", "Users", "Deactivate user");

  for (const [resource, tag, schema] of [
    ["academic-sessions", "Academic sessions", "AcademicSession"], ["classes", "Classes", "Class"],
    ["sections", "Sections", "Section"], ["subjects", "Subjects", "Subject"],
    ["teacher-assignments", "Teacher assignments", "TeacherAssignment"], ["holidays", "Holidays", "Holiday"],
  ]) {
    add("get", `/${resource}`, tag, `List ${resource}`, { parameters: pagination });
    add("post", `/${resource}`, tag, `Create ${tag.toLowerCase()} record`, { body: jsonBody(schema), created: true });
    add("put", `/${resource}/{id}`, tag, `Update ${tag.toLowerCase()} record`, { body: jsonBody(schema) });
    add("delete", `/${resource}/{id}`, tag, `Delete ${tag.toLowerCase()} record`);
  }

  add("get", "/students", "Students", "List students", { parameters: [...pagination, search] });
  add("post", "/students", "Students", "Create student", { body: jsonBody("Student"), created: true });
  add("get", "/students/{id}", "Students", "Get student");
  add("put", "/students/{id}", "Students", "Update student", { body: jsonBody("Student") });
  add("patch", "/students/{id}/status", "Students", "Change student status", { body: jsonBody("Status") });
  add("post", "/students/{id}/enroll", "Students", "Enroll student", { body: jsonBody("Enrollment"), created: true });
  add("get", "/students/{id}/enrollments", "Students", "List student enrollments");

  add("post", "/attendance", "Attendance", "Record attendance", { body: jsonBody("Attendance"), created: true });
  add("get", "/attendance", "Attendance", "List attendance", { parameters: [...pagination, query("attendance_date", date), query("status")] });
  add("get", "/attendance/summary", "Attendance", "Summarize attendance");
  add("get", "/attendance/student/{id}", "Attendance", "Get student attendance");
  add("get", "/attendance/class/{id}", "Attendance", "Get class attendance");
  add("get", "/attendance/date/{date}", "Attendance", "Get attendance by date");
  add("get", "/attendance/{id}", "Attendance", "Get attendance record");
  add("put", "/attendance/{id}", "Attendance", "Update attendance", { body: jsonBody("AttendanceUpdate") });

  for (const [endpoint, summary, parameters] of [
    ["dashboard", "Dashboard report"], ["attendance", "Attendance report"],
    ["student-attendance", "Student attendance report", [query("student_id", uuid)]],
    ["teacher-attendance", "Teacher attendance report", [query("teacher_id", uuid)]],
    ["institute-summary", "Institute summary"], ["district-summary", "District summary"],
    ["circle-summary", "Circle summary"], ["export", "Export attendance CSV"],
  ]) {
    add("get", `/reports/${endpoint}`, "Reports", summary, {
      parameters,
      ...(endpoint === "export" ? { responses: { "200": { description: "CSV file", content: { "text/csv": { schema: text } } } } } : {}),
    });
  }

  return {
    paths,
    security: [{ BearerAuth: [] }],
    components: {
      securitySchemes: {
        BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "Access token from login or refresh." },
        RefreshToken: { type: "apiKey", in: "header", name: "X-Refresh-Token", description: "Raw refresh token; used only on the refresh endpoint." },
      },
      schemas,
    },
  };
}
