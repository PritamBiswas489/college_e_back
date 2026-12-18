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

Swagger served by the API works from the API's own origin. For a separate web app,
add its exact origin (including scheme and port) to the comma-separated `CORS_ORIGINS`
in `.env`, then restart the backend. `localhost` and `127.0.0.1` are different origins.

## Profile picture uploads

Use `multipart/form-data` for profile pictures:

- `POST /api/v1/users` field: `profilePicture`
- `PUT /api/v1/users/:id` field: `profilePicture`

Allowed formats are JPEG, PNG and WebP. The maximum file size is 5 MB. Uploaded pictures are
served under `/uploads/profiles/` and replacing a picture removes the old local file.
"# colleege_e_back" 
"# college_e_back" 
