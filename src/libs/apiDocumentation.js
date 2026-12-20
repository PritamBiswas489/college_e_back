const idSchema = { type: "string", pattern: "^[1-9][0-9]{0,18}$", description: "Positive PostgreSQL BIGINT ID encoded as a decimal string (maximum 9223372036854775807)." };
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
  CurrentUser: object({
    user: object({ id: idSchema, full_name: text, email: text, mobile: text, active, is_protected_admin: active }),
    profile: { allOf: [schemaRef("Profile")], nullable: true },
    mustChangePassword: active,
    roles: { type: "array", items: text },
    roleAssignments: { type: "array", items: object({ role_id: idSchema, org_unit_id: { ...idSchema, nullable: true } }) },
    permissions: { type: "array", items: text },
    rolePermissions: { type: "array", items: object({ role: text, permission: text }) },
  }),
  ChangePassword: object({ currentPassword: { type: "string", format: "password" }, newPassword: { type: "string", format: "password", minLength: 8 } }, ["currentPassword", "newPassword"]),
  ResetPassword: object({ token: text, newPassword: { type: "string", format: "password", minLength: 8 } }, ["token", "newPassword"]),
  Organization: object({ name: text, code: text, parent_id: idSchema, address: text, active }),
  Profile: object({ employee_code: text, designation: text, gender: text, date_of_birth: date, address: text }),
  User: object({
    full_name: text, email: { type: "string", format: "email" }, mobile: text,
    password: { type: "string", format: "password" }, role_id: idSchema, org_unit_id: idSchema,
    active, profile: schemaRef("Profile"),
  }),
  UserMultipart: object({
    full_name: text, email: { type: "string", format: "email" }, mobile: text,
    password: { type: "string", format: "password" }, role_id: idSchema, org_unit_id: idSchema,
    active: { type: "string", enum: ["true", "false"] },
    profile: { type: "string", description: "JSON-encoded profile object." },
    profilePicture: { type: "string", format: "binary", description: "JPEG, PNG or WebP, up to 5 MB." },
    employee_code: text, designation: text, gender: text, date_of_birth: date, address: text,
  }),
  Status: object({ active }, ["active"]),
  AcademicSession: object({ name: text, start_date: date, end_date: date, active }),
  Class: object({ academic_session_id: idSchema, org_unit_id: idSchema, name: text, level: { type: "integer", minimum: 1, maximum: 12 }, active }),
  Section: object({ class_id: idSchema, name: text, room: text, active }),
  Subject: object({ org_unit_id: idSchema, name: text, code: text, active }),
  TeacherAssignment: object({ teacher_id: idSchema, academic_session_id: idSchema, org_unit_id: idSchema, class_id: idSchema, section_id: idSchema, subject_id: idSchema }),
  Student: object({ admission_number: text, full_name: text, date_of_birth: date, gender: text, guardian_name: text, guardian_mobile: text, address: text, active }),
  Enrollment: object({ academic_session_id: idSchema, org_unit_id: idSchema, class_id: idSchema, section_id: idSchema, roll_number: text, status: text }),
  Attendance: object({
    student_id: idSchema, org_unit_id: idSchema, academic_session_id: idSchema, class_id: idSchema, section_id: idSchema,
    attendance_date: date, status: { type: "string", enum: ["Present", "Absent", "Late", "Leave"] }, remarks: text,
  }),
  AttendanceUpdate: object({ status: { type: "string", enum: ["Present", "Absent", "Late", "Leave"] }, remarks: text }),
  BulkAttendance: object({
    org_unit_id: idSchema, academic_session_id: idSchema, class_id: idSchema, section_id: idSchema,
    attendance_date: date,
    records: {
      type: "array", minItems: 1, maxItems: 500,
      items: object({
        student_id: idSchema,
        status: { type: "string", enum: ["Present", "Absent", "Late", "Leave"] },
        remarks: { type: "string", nullable: true },
      }, ["student_id", "status"]),
    },
  }, ["org_unit_id", "academic_session_id", "class_id", "section_id", "attendance_date", "records"]),
  StaffAttendanceCreate: object({
    org_unit_id: idSchema,
    latitude: { type: "number", minimum: -90, maximum: 90 },
    longitude: { type: "number", minimum: -180, maximum: 180 },
  }, ["org_unit_id", "latitude", "longitude"]),
  StaffAttendance: object({
    id: idSchema, user_id: idSchema, org_unit_id: idSchema, attendance_date: date,
    latitude: { type: "number" }, longitude: { type: "number" },
    created_at: { type: "string", format: "date-time" },
  }),
  Holiday: object({ org_unit_id: idSchema, name: text, holiday_date: date, recurring: active }),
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
      schema: match[1] === "date" ? date : idSchema,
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
  add("get", "/auth/me", "Authentication", "Get current user, roles and permissions", {
    description: "Super Super Admin bypasses permission checks even when a code is not listed.",
    responses: {
      "200": { description: "Current user", content: { "application/json": { schema: object({ success: active, data: schemaRef("CurrentUser") }) } } },
      "401": { description: "Invalid or missing authentication" },
    },
  });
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
  add("get", "/roles/assignable", "Roles", "List roles available when creating a user");
  add("get", "/roles", "Roles", "List roles");
  add("get", "/permissions", "Roles", "List permissions");
  add("get", "/roles/{id}/permissions", "Roles", "List role permissions");
  add("put", "/roles/{id}/permissions", "Roles", "Replace role permissions", {
    description: "Only the protected Super Super Admin can change role permissions.",
    body: jsonBody(object({ permission_ids: { type: "array", items: idSchema } }, ["permission_ids"])),
  });
  add("get", "/users/{id}/roles", "Roles", "List user role assignments");
  add("put", "/users/{id}/roles", "Roles", "Replace user role assignments", {
    description: "Only the protected Super Super Admin can reassign users. The protected account and role cannot be reassigned.",
    body: jsonBody(object({ assignments: { type: "array", minItems: 1, items: object({ role_id: idSchema, org_unit_id: { ...idSchema, nullable: true } }, ["role_id", "org_unit_id"]) } }, ["assignments"])),
  });

  add("get", "/academic-organizations", "Academic lookups", "List organizations available for academic records", { parameters: pagination });
  add("get", "/academic-staff", "Academic lookups", "List staff assigned to organizations in academic scope", { parameters: [...pagination, query("org_unit_id", idSchema)] });

  for (const [resource, tag, schema] of [
    ["academic-sessions", "Academic sessions", "AcademicSession"], ["classes", "Classes", "Class"],
    ["sections", "Sections", "Section"], ["subjects", "Subjects", "Subject"],
    ["teacher-assignments", "Teacher assignments", "TeacherAssignment"], ["holidays", "Holidays", "Holiday"],
  ]) {
    add("get", `/${resource}`, tag, `List ${resource}`, {
      parameters: [
        ...pagination,
        ...(["classes", "sections", "subjects", "teacher-assignments"].includes(resource) ? [query("org_unit_id", idSchema)] : []),
        ...(resource === "classes" ? [query("academic_session_id", idSchema)] : []),
        ...(resource === "sections" ? [query("class_id", idSchema)] : []),
        ...(resource === "teacher-assignments" ? [query("class_id", idSchema), query("section_id", idSchema), query("subject_id", idSchema), query("teacher_search")] : []),
      ],
      ...(resource === "classes" ? { description: "Class records include organization_name and academic_session_name." } : {}),
      ...(resource === "sections" ? { description: "Section records include class_name and class_org_unit_id." } : {}),
      ...(resource === "subjects" ? { description: "Subject records include organization_name." } : {}),
      ...(resource === "teacher-assignments" ? { description: "Assignment records include teacher_name, academic_session_name, organization_name, class_name, section_name and subject_name." } : {}),
    });
    add("post", `/${resource}`, tag, `Create ${tag.toLowerCase()} record`, { body: jsonBody(schema), created: true });
    add("put", `/${resource}/{id}`, tag, `Update ${tag.toLowerCase()} record`, { body: jsonBody(schema) });
    add("delete", `/${resource}/{id}`, tag, `Delete ${tag.toLowerCase()} record`);
  }

  add("get", "/students", "Students", "List students", {
    parameters: [
      { name: "district_id", in: "query", required: true, schema: text },
      { name: "circle_id", in: "query", required: true, schema: text },
      { name: "institute_id", in: "query", required: true, schema: text },
      search,
    ],
  });
  add("post", "/students", "Students", "Create student", { body: jsonBody("Student"), created: true });
  add("get", "/students/{id}", "Students", "Get student");
  add("put", "/students/{id}", "Students", "Update student", { body: jsonBody("Student") });
  add("patch", "/students/{id}/status", "Students", "Change student status", { body: jsonBody("Status") });
  add("post", "/students/{id}/enroll", "Students", "Enroll student", { body: jsonBody("Enrollment"), created: true });
  add("get", "/students/{id}/enrollments", "Students", "List student enrollments");

  add("post", "/attendance", "Attendance", "Record attendance", { body: jsonBody("Attendance"), created: true });
  add("post", "/attendance/bulk", "Attendance", "Record attendance for multiple students", {
    body: jsonBody("BulkAttendance"),
    description: "Creates all records for one class, section and date atomically. Duplicate or invalid entries reject the whole batch.",
    responses: {
      "201": { description: "All attendance records created" },
      "400": { description: "Invalid batch or unmatched enrollment" },
      "401": { description: "Authentication required" },
      "403": { description: "Insufficient permission or organization scope" },
      "409": { description: "Attendance already exists" },
    },
  });
  add("get", "/attendance/sheet", "Attendance", "Roster for marking attendance", {
    parameters: [query("academic_session_id"), query("class_id"), query("section_id"), query("attendance_date", date), query("org_unit_id"), query("student_id")],
    description: "Lists active students in one class and section with their saved status for the date. org_unit_id may be omitted when the caller has exactly one institute in scope.",
    responses: {
      "200": { description: "Roster rows and the resolved context used for saving" },
      "400": { description: "Missing class, section, session or date" },
      "403": { description: "Organization outside scope" },
    },
  });
  add("post", "/attendance/mark", "Attendance", "Save a marked roster", {
    body: jsonBody("BulkAttendance"),
    description: "Creates missing attendance rows and updates existing rows for the same students and date in one transaction.",
    responses: {
      "200": { description: "Counts of created and updated records" },
      "400": { description: "Invalid batch or unmatched enrollment" },
      "403": { description: "Insufficient permission or organization scope" },
    },
  });
  add("get", "/attendance", "Attendance", "List attendance", { parameters: [...pagination, query("attendance_date", date), query("status")] });
  add("get", "/attendance/summary", "Attendance", "Summarize attendance");
  add("get", "/attendance/student/{id}", "Attendance", "Get student attendance");
  add("get", "/attendance/class/{id}", "Attendance", "Get class attendance");
  add("get", "/attendance/date/{date}", "Attendance", "Get attendance by date");
  add("get", "/attendance/{id}", "Attendance", "Get attendance record");
  add("put", "/attendance/{id}", "Attendance", "Update attendance", { body: jsonBody("AttendanceUpdate") });
  add("get", "/staff-attendance/institutes", "Staff attendance", "List my assigned institutes", {
    description: "Lists active institutes where the current user has a Teacher or Teaching Staff role.",
  });
  add("post", "/staff-attendance", "Staff attendance", "Record my daily attendance", {
    body: jsonBody("StaffAttendanceCreate"),
    description: "One check-in per user per day, using the server date in Asia/Kolkata. Coordinates are supplied by the device and are not independently verified.",
    responses: {
      "201": { description: "Check-in created", content: { "application/json": { schema: object({ success: active, data: schemaRef("StaffAttendance") }) } } },
      "400": { description: "Invalid institute or coordinates" },
      "401": { description: "Authentication required" },
      "403": { description: "No eligible assignment at this institute" },
      "409": { description: "Already checked in today" },
    },
  });

  for (const [endpoint, summary, parameters] of [
    ["dashboard", "Dashboard report"], ["attendance", "Attendance report"],
    ["student-attendance", "Student attendance report", [query("student_id", idSchema)]],
    ["teacher-attendance", "Teacher attendance report", [query("teacher_id", idSchema)]],
    ["institute-summary", "Institute summary"], ["district-summary", "District summary"],
    ["circle-summary", "Circle summary"], ["export", "Export attendance CSV"],
  ]) {
    add("get", `/reports/${endpoint}`, "Reports", summary, {
      parameters,
      ...(endpoint === "export" ? { responses: { "200": { description: "CSV file", content: { "text/csv": { schema: text } } } } } : {}),
    });
  }

  add("get", "/reports/student-attendance-count", "Reports", "Count student attendance", {
    description: "Total attendance records within the caller's organization scope. Omitted filters are not applied; org_unit_id must be an authorized institute.",
    parameters: [query("org_unit_id", idSchema), query("academic_session_id", idSchema), query("class_id", idSchema), query("section_id", idSchema), query("attendance_date", date)],
  });
  add("get", "/reports/teacher-attendance-count", "Reports", "Count teacher attendance", {
    description: "Total staff check-in records within the caller's organization scope. Omitted filters are not applied; org_unit_id must be an authorized institute.",
    parameters: [query("org_unit_id", idSchema), query("attendance_date", date)],
  });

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
