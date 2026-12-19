import { QueryTypes } from "sequelize";
import { sequelize } from "../libs/sequelize.js";
import { normalizeId } from "../utils/ids.js";

const assignedInstitutes = `
  FROM user_roles ur
  JOIN roles r ON r.id = ur.role_id
  JOIN org_units o ON o.id = ur.org_unit_id
  WHERE ur.user_id = :userId
    AND r.name IN ('Teacher', 'Teaching Staff')
    AND o.type = 'INSTITUTE' AND o.active = TRUE
`;

function error(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

export class StaffAttendanceService {
  constructor(database = sequelize) {
    this.database = database;
  }

  async listInstitutes(userId) {
    return this.database.query(
      `SELECT DISTINCT o.id, o.name, o.code ${assignedInstitutes} ORDER BY o.name, o.id`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );
  }

  async create(userId, body) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !normalizeId(body.org_unit_id)) {
      throw error("A valid institute org_unit_id is required", 400);
    }
    const org_unit_id = normalizeId(body.org_unit_id);
    const { latitude, longitude } = body;
    if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw error("Valid numeric latitude and longitude are required", 400);
    }

    const rows = await this.database.query(`
      INSERT INTO staff_attendance (user_id, org_unit_id, latitude, longitude)
      SELECT :userId, o.id, :latitude, :longitude
      ${assignedInstitutes} AND o.id = :orgUnitId
      GROUP BY o.id
      ON CONFLICT (user_id, attendance_date) DO NOTHING
      RETURNING id, user_id, org_unit_id, attendance_date, latitude, longitude, created_at
    `, {
      replacements: { userId, orgUnitId: org_unit_id, latitude, longitude },
      type: QueryTypes.SELECT,
    });
    if (rows.length) return rows[0];
    const institutes = await this.listInstitutes(userId);
    if (!institutes.some((institute) => normalizeId(institute.id) === org_unit_id)) {
      throw error("You are not assigned as teaching staff or teacher at this active institute", 403);
    }
    throw error("Attendance has already been recorded today", 409);
  }
}
