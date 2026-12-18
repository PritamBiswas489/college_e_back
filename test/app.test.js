import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

test("root route identifies the application", async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.application, "backCollegeEAttendance");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("health route returns service status", async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "ok");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("unknown routes return a not found error", async () => {
  const server = createApp().listen(0);

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/missing`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "Not found" });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("OpenAPI document lists the available routes", async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api-docs.json`);
    const document = await response.json();

    assert.equal(response.status, 200);
    assert.equal(document.openapi, "3.0.3");
    assert.ok(document.paths["/"]);
    assert.ok(document.paths["/health"]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
