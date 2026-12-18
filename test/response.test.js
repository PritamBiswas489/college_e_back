import test from "node:test";
import assert from "node:assert/strict";
import { sendError, sendSuccess } from "../src/helpers/response.js";

function createResponse() {
  return {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("sendSuccess sends the supplied body and status", () => {
  const res = createResponse();
  const body = { id: 1 };

  assert.equal(sendSuccess(res, body, 201), res);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body, body);
  assert.equal(sendSuccess(createResponse(), body).statusCode, 200);
});

test("sendError sends an error message and status", () => {
  const res = createResponse();

  assert.equal(sendError(res, "Invalid input", 422), res);
  assert.equal(res.statusCode, 422);
  assert.deepEqual(res.body, { error: "Invalid input" });
  assert.equal(sendError(createResponse(), "Internal server error").statusCode, 500);
});
