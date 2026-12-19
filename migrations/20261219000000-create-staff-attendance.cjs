"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      CREATE TABLE staff_attendance (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        org_unit_id UUID NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
        attendance_date DATE NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date),
        latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
        longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT staff_attendance_user_date_unique UNIQUE (user_id, attendance_date)
      );
      CREATE INDEX staff_attendance_org_date_idx ON staff_attendance (org_unit_id, attendance_date);
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("staff_attendance");
  },
};
