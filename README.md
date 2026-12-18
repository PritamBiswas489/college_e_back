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
"# colleege_e_back" 
"# college_e_back" 
