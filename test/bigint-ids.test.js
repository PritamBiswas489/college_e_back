import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBodyIds, normalizeId, validateIdParam } from "../src/utils/ids.js";

test("BIGINT IDs preserve precision and reject invalid or unsafe values", () => {
  assert.equal(normalizeId("9223372036854775807"), "9223372036854775807");
  assert.equal(normalizeId(12), "12");
  for (const value of ["0", "-1", "01", "9223372036854775808", "1.5", 9007199254740992, null, "not-an-id"]) {
    assert.equal(normalizeId(value), null);
  }
});

test("body IDs normalize nested safe numbers and reject imprecise numbers", () => {
  const req = { body: { org_unit_id: 12, records: [{ student_id: "9223372036854775807" }], permission_ids: [1, "2"] } };
  let called = false;
  normalizeBodyIds(req, {}, () => { called = true; });
  assert.equal(called, true);
  assert.deepEqual(req.body, { org_unit_id: "12", records: [{ student_id: "9223372036854775807" }], permission_ids: ["1", "2"] });
  let status;
  normalizeBodyIds({ body: { student_id: 9007199254740992 } }, {
    status(code) { status = code; return this; },
    json() {},
  }, () => assert.fail("unsafe ID was accepted"));
  assert.equal(status, 400);
});

test("route parameters reject IDs outside the BIGINT range", () => {
  let status;
  validateIdParam({}, { status(code) { status = code; return this; }, json() {} }, () => assert.fail("invalid ID was accepted"), "9223372036854775808");
  assert.equal(status, 400);
});
