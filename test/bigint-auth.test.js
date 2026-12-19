import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { AuthService } from "../src/Services/AuthService.js";
import { sequelize, AuditLog, RefreshToken, User } from "../src/libs/sequelize.js";
import { hashToken, verifyAccessToken, verifyRefreshToken } from "../src/utils/tokens.js";

test("login and refresh retain signed sessions with BIGINT identifiers", async (t) => {
  const service = new AuthService();
  const user = { id: "9223372036854775807", email: "test@example.com", active: true, must_change_password: false, password_hash: await bcrypt.hash("test-password", 4) };
  const sessions = new Map();
  let nextId = 100;
  t.mock.method(User, "findOne", async () => user);
  t.mock.method(User, "findByPk", async () => user);
  t.mock.method(AuditLog, "create", async () => ({}));
  t.mock.method(service, "getRoles", async () => ["Teacher"]);
  t.mock.method(sequelize, "transaction", async (callback) => callback({}));
  t.mock.method(sequelize, "query", async () => [[{ id: String(nextId++) }], {}]);
  t.mock.method(RefreshToken, "create", async (values) => {
    const row = { ...values, update: async (changes) => Object.assign(row, changes) };
    sessions.set(row.id, row);
    return row;
  });
  t.mock.method(RefreshToken, "findByPk", async (id) => sessions.get(id));

  const first = await service.login({ email: user.email, password: "test-password" }, { ip: "127.0.0.1" });
  const access = verifyAccessToken(first.accessToken);
  const refresh = verifyRefreshToken(first.refreshToken);
  assert.equal(access.sub, user.id);
  assert.equal(access.sid, "100");
  assert.equal(refresh.sid, "100");
  assert.equal(sessions.get("100").token_hash, hashToken(first.refreshToken));
  const rotated = await service.refreshToken(first.refreshToken);
  assert.equal(verifyAccessToken(rotated.accessToken).sid, "101");
  assert.equal(verifyRefreshToken(rotated.refreshToken).fid, refresh.fid);
  assert.equal(sessions.get("100").replaced_by_token_id, "101");
  assert.ok(sessions.get("100").revoked_at);
});
