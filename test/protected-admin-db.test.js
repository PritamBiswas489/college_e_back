import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import "dotenv/config";

const require = createRequire(import.meta.url);
const migration = require("../migrations/20261218000004-protect-super-super-admin.cjs");
const connectionString = process.env.TEST_DATABASE_URL;
const runDatabaseTest = Boolean(connectionString) || process.env.RUN_DB_INTEGRATION_TESTS === "1";

test("migration protects the unique Super Super Admin", { skip: !runDatabaseTest }, async () => {
  const client = new pg.Client(connectionString ? { connectionString } : {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  await client.connect();
  try {
    await client.query("BEGIN");
    const schema = `test_protected_admin_${randomBytes(8).toString("hex")}`;
    await client.query(`CREATE SCHEMA "${schema}"; SET LOCAL search_path TO "${schema}", pg_temp, public`);
    await client.query(`
      CREATE TEMP TABLE roles (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT UNIQUE NOT NULL,
        level SMALLINT UNIQUE NOT NULL CHECK (level BETWEEN 1 AND 6), description TEXT);
      CREATE TEMP TABLE users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT UNIQUE NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE);
      CREATE TEMP TABLE org_units (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT UNIQUE NOT NULL);
      CREATE TEMP TABLE user_roles (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES users(id),
        role_id UUID NOT NULL REFERENCES roles(id), org_unit_id UUID REFERENCES org_units(id),
        UNIQUE (user_id, role_id, org_unit_id));
      INSERT INTO roles (name, level) VALUES ('Super Admin', 1);
      INSERT INTO users (email, active) VALUES ('super.admin.demo@collegewb.in', false), ('other@example.test', true);
      INSERT INTO org_units (code) VALUES ('WB');
      INSERT INTO user_roles (user_id, role_id, org_unit_id)
        SELECT u.id, r.id, o.id FROM users u, roles r, org_units o
        WHERE u.email = 'super.admin.demo@collegewb.in';
    `);
    await migration.up({ sequelize: {
      transaction: (callback) => callback({}),
      query: (sql) => client.query(sql),
    } });
    const result = await client.query(`
      SELECT u.is_protected_admin, u.active, r.name FROM users u
      JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
      WHERE u.email = 'super.admin.demo@collegewb.in'
    `);
    assert.deepEqual(result.rows, [{ is_protected_admin: true, active: true, name: "Super Super Admin" }]);
    const forbidden = [
      "DELETE FROM users WHERE is_protected_admin",
      "UPDATE users SET active = false WHERE is_protected_admin",
      "DELETE FROM user_roles WHERE role_id = (SELECT id FROM roles WHERE name = 'Super Super Admin')",
      "INSERT INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE u.email = 'other@example.test' AND r.name = 'Super Super Admin'",
      "UPDATE roles SET name = 'Other' WHERE name = 'Super Super Admin'",
    ];
    for (const sql of forbidden) {
      await client.query("SAVEPOINT protected_check");
      await assert.rejects(client.query(sql));
      await client.query("ROLLBACK TO SAVEPOINT protected_check");
    }
    const duplicate = await client.query(`
      INSERT INTO user_roles (user_id, role_id, org_unit_id)
      SELECT u.id, r.id, o.id FROM users u, roles r, org_units o
      WHERE u.is_protected_admin AND r.name = 'Super Super Admin' AND o.code = 'WB'
      ON CONFLICT (user_id, role_id, org_unit_id) DO NOTHING
    `);
    assert.equal(duplicate.rowCount, 0);
    for (const file of ["01_roles.sql", "05_user_roles.sql"]) {
      const seed = await readFile(new URL(`../database/seeds/${file}`, import.meta.url), "utf8");
      await client.query(seed.replace(/^BEGIN;\s*/i, "").replace(/COMMIT;\s*$/i, ""));
      await client.query(seed.replace(/^BEGIN;\s*/i, "").replace(/COMMIT;\s*$/i, ""));
    }
    const assignments = await client.query(`
      SELECT COUNT(*)::int AS count FROM user_roles ur
      JOIN roles r ON r.id = ur.role_id WHERE r.name = 'Super Super Admin'
    `);
    assert.equal(assignments.rows[0].count, 1);
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
});
