import test from "node:test";
import assert from "node:assert/strict";
import { AuthService } from "../src/Services/AuthService.js";
import { sequelize, User, UserProfile, UserRole } from "../src/libs/sequelize.js";

test("current user includes roles and permissions without requesting password hashes", async (t) => {
  const service = new AuthService();
  t.mock.method(User, "findByPk", async (id, options) => {
    assert.equal(id, "user-1");
    assert.deepEqual(options.attributes.exclude, ["password_hash"]);
    return { must_change_password: true, toJSON: () => ({ id, full_name: "Teacher" }) };
  });
  t.mock.method(UserProfile, "findOne", async () => ({ designation: "Teacher" }));
  t.mock.method(UserRole, "findAll", async (options) => {
    assert.deepEqual(options.where, { user_id: "user-1" });
    assert.deepEqual(options.attributes, ["role_id", "org_unit_id"]);
    return [{ role_id: "teacher-role", org_unit_id: "institute-a" }];
  });
  t.mock.method(service, "getRoles", async () => ["Teacher"]);
  t.mock.method(sequelize, "query", async (sql, options) => {
    assert.equal(options.replacements.userId, "user-1");
    return [[{ role_name: "Teacher", code: "attendance.view" }, { role_name: "Teacher", code: "students.view" }], {}];
  });

  assert.deepEqual(await service.getMe("user-1"), {
    user: { id: "user-1", full_name: "Teacher" },
    mustChangePassword: true,
    profile: { designation: "Teacher" },
    roles: ["Teacher"],
    roleAssignments: [{ role_id: "teacher-role", org_unit_id: "institute-a" }],
    permissions: ["attendance.view", "students.view"],
    rolePermissions: [
      { role: "Teacher", permission: "attendance.view" },
      { role: "Teacher", permission: "students.view" },
    ],
  });
});

test("current user does not hide permission lookup errors", async (t) => {
  const service = new AuthService();
  t.mock.method(User, "findByPk", async () => null);
  t.mock.method(UserProfile, "findOne", async () => null);
  t.mock.method(UserRole, "findAll", async () => []);
  t.mock.method(service, "getRoles", async () => []);
  t.mock.method(sequelize, "query", async () => { throw new Error("database unavailable"); });
  await assert.rejects(service.getMe("user-1"), /database unavailable/);
});
