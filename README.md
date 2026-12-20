# backCollegeEAttendance

ES Module-based Express backend using a class-based routes, controllers, services, and modules architecture.

## Setup

1. Copy `.env.example` to `.env`.
2. Configure the PostgreSQL connection settings.
3. Run `npm install`.
4. Run `npm run migrate`.
5. Start the server with `npm run dev`.

The server is available at `http://localhost:3000`. Use `GET /health` for the health check.

Swagger UI is available at `http://localhost:3000/api-docs` and the OpenAPI JSON document at
`http://localhost:3000/api-docs.json`.

## Response helpers

Import `sendSuccess` and `sendError` from `src/helpers/response.js` to send JSON responses:

```js
sendSuccess(res, { id: 1 }, 201); // defaults to HTTP 200
sendError(res, "Not found", 404); // defaults to HTTP 500; body: { error: "Not found" }
```

Success responses use the provided data as the response body. These helpers are for
responses with a JSON body, not status codes such as 204 that have no body.

## Commands

- `npm start` - Start the server.
- `npm run dev` - Start with Nodemon.
- `npm test` - Run tests.
- `npm run migrate` - Apply pending Sequelize migrations.
- `npm run migrate:undo` - Undo the latest migration.
- `npm run migrate:status` - Show migration status.

## College attendance database

The PostgreSQL table migration is at `migrations/20261218000000-create-attendance-database.cjs`.
Repeatable demo SQL files are under `database/seeds/` and must be run in numeric order.
Run the complete schema and demo setup with:

```sh
npm run database:setup
```

`database:setup` runs migrations and demo seeds. It resets demo passwords and other demo
data, so do not run it against production. The seeded account
`super.admin.demo@collegewb.in` is the protected Super Super Admin. Change its demo
password immediately and never use this demo account or seed in production.
The former `Super Admin` role is now `Organization`, with its existing permissions.
The protected account cannot be deleted or deactivated, and its role cannot be assigned
to another user. Super Super Admin bypasses role and permission checks and has access
to all organization scopes.

The academic permission migration removes create and update grants from District Admin
and Circle Admin roles while leaving their other permissions unchanged. Users with another
role may still receive those permissions through that role. The removed grants cannot be
restored automatically by migration rollback; an administrator can reassign them.

### BIGINT ID conversion

The BIGINT migration **deletes all application data and invalidates existing sessions**.
Back up the intended database first. PostgreSQL uses signed 64-bit `BIGINT`, not
`BIGINT(255)`. IDs and foreign keys are returned as decimal strings to preserve
precision in JavaScript; send them as strings (safe integer JSON numbers are accepted).
`role_permissions` keeps its composite key. `SequelizeMeta` is migration metadata,
not an application table.

To explicitly authorize the one-time reset and reseed in PowerShell, check the
database settings in `.env`, then run:

```powershell
$env:ALLOW_BIGINT_DATA_RESET = "1"
npm run database:setup
Remove-Item Env:\ALLOW_BIGINT_DATA_RESET
```

The migration refuses to run without this flag. It cannot be rolled back; restore a
backup to recover old UUID records. The flag is not needed after the migration has run.
Refresh-token family identifiers remain UUIDs because they are not table keys.

## REST API

Start the API with `npm start`. Authentication and protected endpoints are available under
`/api/v1`. Swagger UI is at `/api-docs`, and the OpenAPI JSON is at `/api-docs.json`.
The Postman collection is at `postman/college-e-attendance.postman_collection.json`.

### Swagger authentication

1. Open `/api-docs` and run `POST /api/v1/auth/login` with an account's credentials.
2. Select **Authorize**, paste the returned `accessToken` into **BearerAuth** (without
   the `Bearer` prefix), and paste `refreshToken` into **RefreshToken**.
3. Use **Try it out** for protected endpoints. When refreshing, Swagger sends the
   refresh token as `X-Refresh-Token`. After rotation, replace both tokens in Authorize.

App and admin clients send `Authorization: Bearer <accessToken>` to protected endpoints
and `X-Refresh-Token: <refreshToken>` to `POST /api/v1/auth/refresh-token`. A refresh
does not require an access token. The existing JSON `refreshToken` field and refresh
cookie remain supported for compatibility; the header takes precedence. Do not send
refresh tokens to unrelated endpoints. Use HTTPS and secure device storage in production.

`GET /api/v1/auth/me` returns the authenticated user's profile, assigned role names,
permission codes, role-permission pairs, and the user's role and organization
assignments. The protected Super Super Admin bypasses permission checks even
when a permission code is not listed. Clients may use these values to present relevant
controls, but the API remains responsible for authorization.

### Roles, permissions and organization scope

The API checks permissions for each action and limits organization-scoped data to
the assignments that grant that permission. On role-restricted routes, the same
assignment must satisfy the role and permission requirements. User changes are
rejected if any of the target user's assignments lie outside the caller's scope.
Academic sessions follow the existing global API authorization checks.

Use `/api/v1/roles/assignable` when creating a user; a parent may assign a lower-level
role only within its permitted scope. `/api/v1/roles` and `/api/v1/permissions`
list available roles and permissions when authorized. Only Super Super Admin can
replace a role's permissions with `PUT /api/v1/roles/{id}/permissions`, or replace
a user's assignments with `PUT /api/v1/users/{id}/roles`. These changes are audited.
The protected Super Super Admin cannot be reassigned, deleted, or deactivated.

Swagger served by the API works from the API's own origin. For a separate web app,
add its exact origin (including scheme and port) to the comma-separated `CORS_ORIGINS`
in `.env`, then restart the backend. `localhost` and `127.0.0.1` are different origins.

### Staff self-attendance

Teachers and teaching staff can call `GET /api/v1/staff-attendance/institutes` to
choose an active institute where they hold that role. Send a bearer access token and
POST `/api/v1/staff-attendance` with JSON:

```json
{ "org_unit_id": "1", "latitude": 22.5726, "longitude": 88.3639 }
```

The app must obtain location permission and supply coordinates. The server records
the authenticated user and current date in `Asia/Kolkata`; one check-in per user per
day is allowed across institutes. Duplicate check-ins return 409. Coordinates are
client-supplied and cannot prove the user's actual location.

### Bulk student attendance

`POST /api/v1/attendance/bulk` accepts 1–500 students from the same institute,
session, class, section and date. It requires the `attendance.create` permission and
organization scope. Every student must have a matching active enrollment.

```json
{
  "org_unit_id": "1",
  "academic_session_id": "2",
  "class_id": "3",
  "section_id": "4",
  "attendance_date": "2026-12-19",
  "records": [
    { "student_id": "5", "status": "Present" },
    { "student_id": "6", "status": "Absent", "remarks": "Sick" }
  ]
}
```

The batch is atomic: invalid entries return 400, an out-of-scope institute returns
403, and attendance already recorded for a student, institute and date returns 409.
No records are saved on failure. The authenticated user is recorded as `marked_by`.

## Profile picture uploads

Use `multipart/form-data` for profile pictures:

- `POST /api/v1/users` field: `profilePicture`
- `PUT /api/v1/users/:id` field: `profilePicture`

Allowed formats are JPEG, PNG and WebP. The maximum file size is 5 MB. Uploaded pictures are
served under `/uploads/profiles/` and replacing a picture removes the old local file.
"# colleege_e_back" 
"# college_e_back" 
