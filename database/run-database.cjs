"use strict";

const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { Client } = require("pg");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

async function main() {
  const client = new Client({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || "college_eattendance",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "",
  });

  await client.connect();
  try {
    const seedDirectory = path.join(__dirname, "seeds");
    const seedFiles = fs
      .readdirSync(seedDirectory)
      .filter((file) => /^\d{2}_.*\.sql$/.test(file))
      .sort();

    for (const file of seedFiles) {
      const sql = fs.readFileSync(path.join(seedDirectory, file), "utf8");
      await client.query(sql);
      process.stdout.write(`Seeded ${file}\n`);
    }

    const verification = fs.readFileSync(
      path.join(__dirname, "verification.sql"),
      "utf8"
    );
    await client.query(verification);
    const counts = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM roles) AS roles,
        (SELECT COUNT(*) FROM org_units) AS org_units,
        (SELECT COUNT(*) FROM students) AS students,
        (SELECT COUNT(*) FROM classes) AS classes,
        (SELECT COUNT(*) FROM sections) AS sections,
        (SELECT COUNT(*) FROM attendance) AS attendance,
        (SELECT COUNT(*) FROM user_roles) AS user_roles,
        (SELECT COUNT(*) FROM user_profiles) AS user_profiles,
        (SELECT COUNT(*) FROM student_enrollments) AS enrollments
    `);
    process.stdout.write(`Verification: ${JSON.stringify(counts.rows[0])}\n`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
