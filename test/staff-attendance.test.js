import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { StaffAttendanceService } from "../src/Services/StaffAttendanceService.js";
import { StaffAttendanceController } from "../src/Controller/StaffAttendanceController.js";

const institute = "1";
const otherInstitute = "2";

test("staff attendance rejects invalid institute and coordinates without querying the database", async () => {
  const service = new StaffAttendanceService({ query() { assert.fail("unexpected database query"); } });
  for (const body of [
    {}, { org_unit_id: "bad", latitude: 0, longitude: 0 },
    { org_unit_id: institute, latitude: null, longitude: 0 },
    { org_unit_id: institute, latitude: "1", longitude: 0 },
    { org_unit_id: institute, latitude: 90.01, longitude: 0 },
    { org_unit_id: institute, latitude: 0, longitude: -180.01 },
    { org_unit_id: institute, latitude: Infinity, longitude: 0 },
  ]) {
    await assert.rejects(service.create("user-id", body), { statusCode: 400 });
  }
});

test("self check-in uses authenticated user and reports unauthorized and duplicate attempts", async () => {
  const calls = [];
  let inserted = true;
  const service = new StaffAttendanceService({
    async query(sql, options) {
      calls.push({ sql, ...options.replacements });
      if (sql.includes("INSERT INTO")) return inserted ? [{ id: "created" }] : [];
      return [{ id: institute }];
    },
  });
  const body = { org_unit_id: institute, latitude: 0, longitude: 0, user_id: "other-user" };
  assert.deepEqual(await service.create("authenticated-user", body), { id: "created" });
  assert.equal(calls[0].userId, "authenticated-user");
  assert.equal(calls[0].latitude, 0);
  assert.match(calls[0].sql, /ON CONFLICT \(user_id, attendance_date\) DO NOTHING/);
  inserted = false;
  await assert.rejects(service.create("authenticated-user", body), { statusCode: 409 });
  await assert.rejects(service.create("authenticated-user", { ...body, org_unit_id: otherInstitute }), { statusCode: 403 });
});

test("staff attendance controller returns new check-in and validation errors", async () => {
  const controller = new StaffAttendanceController({
    async create(id, body) {
      if (!body.org_unit_id) throw Object.assign(new Error("Invalid institute"), { statusCode: 400 });
      return { user_id: id, org_unit_id: body.org_unit_id };
    },
  });
  const app = express();
  app.use(express.json(), (req, res, next) => { req.user = { id: "authenticated-user" }; next(); });
  app.post("/staff-attendance", controller.create);
  const server = app.listen(0);
  try {
    const url = `http://127.0.0.1:${server.address().port}/staff-attendance`;
    const post = (body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const created = await post({ org_unit_id: institute, user_id: "other-user" });
    assert.equal(created.status, 201);
    assert.equal((await created.json()).data.user_id, "authenticated-user");
    const invalid = await post({});
    assert.equal(invalid.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
