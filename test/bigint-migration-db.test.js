import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import Sequelize from "sequelize";
import "dotenv/config";
import { createApp } from "../src/app.js";
import { sequelize as appDb } from "../src/libs/sequelize.js";

const require = createRequire(import.meta.url);
const enabled = Boolean(process.env.TEST_DATABASE_URL) || process.env.RUN_DB_INTEGRATION_TESTS === "1";

test("BIGINT reset migrates and reseeds an isolated schema with working constraints", { skip: !enabled }, async (t) => {
  const db = process.env.TEST_DATABASE_URL
    ? new Sequelize(process.env.TEST_DATABASE_URL, { logging: false })
    : new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
      host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), dialect: "postgres", logging: false,
    });
  const transaction = await db.transaction();
  const schema = `bigint_test_${randomBytes(8).toString("hex")}`;
  const query = (sql, options = {}) => db.query(sql, { ...options, transaction });
  const base = db.getQueryInterface();
  const adapter = {
    sequelize: { query, transaction: (callback) => callback(transaction) },
    createTable: (name, columns) => base.createTable({ tableName: name, schema }, columns, { transaction }),
    addColumn: (table, name, definition) => base.addColumn({ tableName: table, schema }, name, definition, { transaction }),
    addIndex: (table, fields) => base.addIndex({ tableName: table, schema }, fields, { transaction }),
  };
  const previous = process.env.ALLOW_BIGINT_DATA_RESET;
  try {
    await query(`CREATE SCHEMA "${schema}"; SET LOCAL search_path TO "${schema}", pg_temp, public`);
    const migrations = (await readdir(new URL("../migrations/", import.meta.url))).filter((file) => file.endsWith(".cjs")).sort();
    for (const file of migrations) {
      if (file.includes("reset-ids-to-bigint")) {
        await query(`
          INSERT INTO org_units (name, code, type) VALUES ('Old state', 'OLD', 'STATE');
          INSERT INTO users (full_name, email, mobile, password_hash) VALUES ('Old user', 'old@example.test', '1234567890', 'old');
        `);
        delete process.env.ALLOW_BIGINT_DATA_RESET;
        await assert.rejects(require(`../migrations/${file}`).up(adapter), /deletes all application data/);
        process.env.ALLOW_BIGINT_DATA_RESET = "1";
      }
      await require(`../migrations/${file}`).up(adapter, Sequelize);
    }

    const seeds = (await readdir(new URL("../database/seeds/", import.meta.url))).filter((file) => /^\d{2}_.*\.sql$/.test(file)).sort();
    for (const file of seeds) {
      const sql = await readFile(new URL(`../database/seeds/${file}`, import.meta.url), "utf8");
      await query(sql.replace(/^BEGIN;\s*/i, "").replace(/COMMIT;\s*$/i, ""));
    }
    const primaryKeys = await query(`
      SELECT t.relname, a.attname, format_type(a.atttypid, a.atttypmod) AS type
      FROM pg_constraint p JOIN pg_class t ON t.oid = p.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      JOIN unnest(p.conkey) AS k(attnum) ON true
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum
      WHERE p.contype = 'p' AND n.nspname = :schema
    `, { replacements: { schema }, type: Sequelize.QueryTypes.SELECT });
    assert.ok(primaryKeys.length >= 20);
    assert.ok(primaryKeys.every((key) => key.type === "bigint"), JSON.stringify(primaryKeys));
    const [summary] = await query(`
      SELECT (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM student_enrollments) AS enrollments,
        (SELECT count(*)::int FROM attendance) AS attendance,
        (SELECT count(*)::int FROM user_roles ur JOIN users u ON u.id = ur.user_id JOIN roles r ON r.id = ur.role_id
          WHERE u.is_protected_admin AND r.name = 'Super Super Admin') AS protected_assignments
    `, { type: Sequelize.QueryTypes.SELECT });
    assert.ok(summary.users > 0 && summary.enrollments > 0 && summary.attendance > 0);
    assert.equal(summary.protected_assignments, 1);
    const [oldData] = await query("SELECT count(*)::int AS count FROM users WHERE email = 'old@example.test'", { type: Sequelize.QueryTypes.SELECT });
    assert.equal(oldData.count, 0);
    const [user] = await query("SELECT id FROM users WHERE is_protected_admin", { type: Sequelize.QueryTypes.SELECT });
    assert.match(user.id, /^[1-9]\d*$/);
    await query("SAVEPOINT constraint_check");
    await assert.rejects(query("DELETE FROM users WHERE is_protected_admin"));
    await query("ROLLBACK TO SAVEPOINT constraint_check");
    await query("SAVEPOINT constraint_check");
    await assert.rejects(query("INSERT INTO user_roles (user_id, role_id) VALUES (9223372036854775807, 9223372036854775807)"));
    await query("ROLLBACK TO SAVEPOINT constraint_check");

    const appQuery = appDb.query.bind(appDb);
    t.mock.method(appDb, "query", (sql, options = {}) => appQuery(sql, { ...options, transaction: options.transaction || transaction }));
    t.mock.method(appDb, "transaction", (callback) => db.transaction({ transaction }, callback));
    const server = createApp().listen(0, "127.0.0.1");
    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
      const login = await fetch(`${baseUrl}/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "super.admin.demo@collegewb.in", password: "123456" }),
      });
      assert.equal(login.status, 200);
      const tokens = (await login.json()).data;
      const headers = { Authorization: `Bearer ${tokens.accessToken}` };
      const me = await fetch(`${baseUrl}/auth/me`, { headers });
      assert.equal(me.status, 200);
      assert.match((await me.json()).data.user.id, /^[1-9]\d*$/);
      const [enrollment] = await query("SELECT student_id, org_unit_id, academic_session_id, class_id, section_id FROM student_enrollments WHERE status = 'Active' LIMIT 1", { type: Sequelize.QueryTypes.SELECT });
      const bulk = await fetch(`${baseUrl}/attendance/bulk`, {
        method: "POST", headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ ...enrollment, attendance_date: "2099-12-19", records: [{ student_id: enrollment.student_id, status: "Present" }] }),
      });
      assert.equal(bulk.status, 201, await bulk.text());
      const refresh = await fetch(`${baseUrl}/auth/refresh-token`, {
        method: "POST", headers: { "X-Refresh-Token": tokens.refreshToken },
      });
      assert.equal(refresh.status, 200);
    } finally {
      await new Promise((resolve) => server.close(resolve));
      t.mock.restoreAll();
      await appDb.close();
    }
  } finally {
    if (previous === undefined) delete process.env.ALLOW_BIGINT_DATA_RESET;
    else process.env.ALLOW_BIGINT_DATA_RESET = previous;
    await transaction.rollback();
    await db.close();
  }
});
