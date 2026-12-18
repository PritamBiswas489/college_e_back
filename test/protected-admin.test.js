import test from "node:test";
import assert from "node:assert/strict";
import { authorizeRole } from "../src/middlewares/authorizeRole.js";
import { authorizePermission } from "../src/middlewares/authorizePermission.js";
import { ResourceService } from "../src/Services/ResourceService.js";
import { User } from "../src/libs/sequelize.js";

test("Super Super Admin passes role and permission checks", async () => {
  const req = { user: { roles: ["Super Super Admin"] } };
  let calls = 0;
  const next = () => { calls += 1; };
  authorizeRole("District Admin")(req, {}, next);
  await authorizePermission("example.permission")(req, {}, next);
  assert.equal(calls, 2);
});

test("unrelated roles do not pass role checks", () => {
  const req = { user: { roles: ["Teacher"] } };
  let status;
  const res = {
    status(code) { status = code; return this; },
    json() {},
  };
  authorizeRole("Organization")(req, res, () => assert.fail("not authorized"));
  assert.equal(status, 403);
});

test("protected account cannot be deactivated or deleted through user service", async (t) => {
  t.mock.method(User, "findByPk", async () => ({
    is_protected_admin: true,
    email: "super.admin.demo@collegewb.in",
  }));
  const service = new ResourceService();
  const req = { params: { id: "protected" }, body: { active: false } };
  await assert.rejects(service.deleteUser(req), { statusCode: 403 });
  await assert.rejects(service.updateUserStatus(req), { statusCode: 403 });
  await assert.rejects(service.updateUser(req), { statusCode: 403 });
});
