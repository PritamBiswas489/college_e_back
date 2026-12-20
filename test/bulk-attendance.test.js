import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { AttendanceService } from "../src/Services/AttendanceService.js";
import { AttendanceController } from "../src/Controller/AttendanceController.js";

const ids = [
  "1", "2", "3", "4", "5",
];
const valid = {
  org_unit_id: ids[0], academic_session_id: ids[1], class_id: ids[2], section_id: ids[3],
  attendance_date: "2026-12-19", records: [{ student_id: ids[4], status: "Present" }],
};

test("bulk attendance rejects invalid batches and out-of-scope institutes before writing", async () => {
  const service = new AttendanceService({
    database: { transaction() { assert.fail("unexpected database write"); } },
  });
  const req = { body: valid, organizationIds: [ids[0]], user: { id: ids[4] } };
  for (const body of [
    { ...valid, attendance_date: "2026-02-29" },
    { ...valid, records: [] },
    { ...valid, records: [{ student_id: ids[4], status: "Missing" }] },
    { ...valid, records: [valid.records[0], { ...valid.records[0], student_id: 5 }] },
    { ...valid, records: Array(501).fill(valid.records[0]) },
  ]) {
    await assert.rejects(service.createBulkAttendance({ ...req, body }), { statusCode: 400 });
  }
  await assert.rejects(service.createBulkAttendance({ ...req, organizationIds: [] }), { statusCode: 403 });
});

test("attendance roster and mark reject invalid input before touching the database", async () => {
  const service = new AttendanceService({
    database: { transaction() { assert.fail("unexpected database write"); } },
  });
  const query = { academic_session_id: ids[1], class_id: ids[2], section_id: ids[3], attendance_date: "2026-12-19", org_unit_id: ids[0] };
  await assert.rejects(service.getAttendanceSheet({ organizationIds: [ids[0]], query: { ...query, class_id: "" } }), { statusCode: 400 });
  await assert.rejects(service.getAttendanceSheet({ organizationIds: [ids[0]], query: { ...query, attendance_date: "19-12-2026" } }), { statusCode: 400 });
  await assert.rejects(service.getAttendanceSheet({ organizationIds: ["9"], query }), { statusCode: 403 });
  const req = { body: valid, organizationIds: [ids[0]], user: { id: ids[4] } };
  await assert.rejects(service.markAttendance({ ...req, body: { ...valid, records: [{ student_id: ids[4], status: "Unknown" }] } }), { statusCode: 400 });
  await assert.rejects(service.markAttendance({ ...req, organizationIds: [] }), { statusCode: 403 });
});

test("bulk controller uses the authenticated request and returns created records", async () => {
  let actor;
  const controller = new AttendanceController({
    async createBulkAttendance(req) { actor = req.user.id; return [{ student_id: ids[4] }]; },
  });
  const app = express();
  app.use(express.json(), (req, res, next) => { req.user = { id: "authenticated" }; next(); });
  app.post("/attendance/bulk", controller.createBulkAttendance);
  const server = app.listen(0);
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/attendance/bulk`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...valid, marked_by: "other" }),
    });
    assert.equal(response.status, 201);
    assert.deepEqual((await response.json()).data, [{ student_id: ids[4] }]);
    assert.equal(actor, "authenticated");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
