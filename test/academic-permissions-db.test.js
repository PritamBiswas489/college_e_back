import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import Sequelize from "sequelize";
import "dotenv/config";

const require = createRequire(import.meta.url);
const migration = require("../migrations/20261220000000-revoke-district-circle-academic-write.cjs");
const enabled = Boolean(process.env.TEST_DATABASE_URL) || process.env.RUN_DB_INTEGRATION_TESTS === "1";

test("academic permission migration revokes only district and circle create and update grants", { skip: !enabled }, async () => {
  const db = process.env.TEST_DATABASE_URL
    ? new Sequelize(process.env.TEST_DATABASE_URL, { logging: false })
    : new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
      host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), dialect: "postgres", logging: false,
    });
  const transaction = await db.transaction();
  const query = (sql, options = {}) => db.query(sql, { ...options, transaction });
  try {
    const schema = `academic_permissions_test_${randomBytes(8).toString("hex")}`;
    await query(`CREATE SCHEMA "${schema}"; SET LOCAL search_path TO "${schema}", pg_temp, public`);
    await query(`
      CREATE TABLE roles (id BIGINT PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE permissions (id BIGINT PRIMARY KEY, code TEXT NOT NULL);
      CREATE TABLE role_permissions (role_id BIGINT NOT NULL, permission_id BIGINT NOT NULL);
      INSERT INTO roles VALUES (1, 'District Admin'), (2, 'Circle Admin'), (3, 'Institute Admin');
      INSERT INTO permissions VALUES (1, 'academic.view'), (2, 'academic.create'), (3, 'academic.update'), (4, 'academic.delete');
      INSERT INTO role_permissions SELECT r.id, p.id FROM roles r CROSS JOIN permissions p;
    `);
    const adapter = { sequelize: { query } };
    await migration.up(adapter);
    await migration.up(adapter);
    const rows = await query(`
      SELECT r.name, p.code FROM role_permissions rp
      JOIN roles r ON r.id = rp.role_id JOIN permissions p ON p.id = rp.permission_id
      ORDER BY r.name, p.code
    `, { type: Sequelize.QueryTypes.SELECT });
    for (const role of ["District Admin", "Circle Admin"]) {
      assert.deepEqual(rows.filter((row) => row.name === role).map((row) => row.code), ["academic.delete", "academic.view"]);
    }
    assert.deepEqual(rows.filter((row) => row.name === "Institute Admin").map((row) => row.code), ["academic.create", "academic.delete", "academic.update", "academic.view"]);
  } finally {
    await transaction.rollback();
    await db.close();
  }
});
