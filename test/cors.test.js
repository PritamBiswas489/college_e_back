import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { Environment } from "../src/config/environment.js";

test("Swagger's same-origin requests work and cross-origin access stays restricted", async () => {
  const server = createApp().listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const sameOrigin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { Origin: baseUrl, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(sameOrigin.status, 400);
    assert.equal(sameOrigin.headers.get("access-control-allow-origin"), baseUrl);

    const denied = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://untrusted.invalid" },
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);

    if (Environment.corsOrigins.length) {
      const allowedOrigin = Environment.corsOrigins[0];
      const preflight = await fetch(`${baseUrl}/api/v1/auth/refresh-token`, {
        method: "OPTIONS",
        headers: {
          Origin: allowedOrigin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "authorization,content-type,x-refresh-token",
        },
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get("access-control-allow-origin"), allowedOrigin);
      assert.match(preflight.headers.get("access-control-allow-headers"), /x-refresh-token/i);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
