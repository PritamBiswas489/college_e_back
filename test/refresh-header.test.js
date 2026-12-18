import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { AuthController } from "../src/Controller/AuthController.js";

test("refresh accepts the header and retains body and cookie compatibility", async () => {
  const seen = [];
  const controller = new AuthController({
    async refreshToken(token) {
      seen.push(token);
      return { accessToken: "access", refreshToken: "rotated", expiresIn: 900 };
    },
    setRefreshCookie() {},
  });
  const app = express();
  app.use(express.json(), cookieParser());
  app.post("/refresh", controller.refreshToken);
  const server = app.listen(0);
  try {
    const url = `http://127.0.0.1:${server.address().port}/refresh`;
    const cases = [
      { headers: { "X-Refresh-Token": "header" } },
      { headers: { "X-Refresh-Token": "header-first", "Content-Type": "application/json", Cookie: "refreshToken=cookie" }, body: JSON.stringify({ refreshToken: "body" }) },
      { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: "body" }) },
      { headers: { Cookie: "refreshToken=cookie" } },
    ];
    for (const options of cases) {
      const response = await fetch(url, { method: "POST", ...options });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).data.refreshToken, "rotated");
    }
    assert.deepEqual(seen, ["header", "header-first", "body", "cookie"]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
