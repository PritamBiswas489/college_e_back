import { ResourceService } from "./ResourceService.js";
import { Op, UniqueConstraintError } from "sequelize";
import { sequelize, Attendance, StudentEnrollment, AuditLog } from "../libs/sequelize.js";
import { normalizeId } from "../utils/ids.js";

const statuses = new Set(["Present", "Absent", "Late", "Leave"]);

export class AttendanceService extends ResourceService {
  constructor(dependencies = {}) {
    super();
    this.database = dependencies.database || sequelize;
    this.attendanceModel = dependencies.attendanceModel || Attendance;
    this.enrollmentModel = dependencies.enrollmentModel || StudentEnrollment;
    this.auditModel = dependencies.auditModel || AuditLog;
  }

  async createBulkAttendance(req) {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw this.error("An attendance batch is required", 400);
    }
    const { attendance_date, records } = body;
    const [org_unit_id, academic_session_id, class_id, section_id] = [body.org_unit_id, body.academic_session_id, body.class_id, body.section_id].map(normalizeId);
    if (![org_unit_id, academic_session_id, class_id, section_id].every(Boolean)) {
      throw this.error("Valid institute, academic session, class and section IDs are required", 400);
    }
    if (!req.organizationIds.some((id) => normalizeId(id) === org_unit_id)) {
      throw this.error("Organization unit outside scope", 403);
    }
    if (typeof attendance_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(attendance_date) ||
        attendance_date.startsWith("0000") ||
        Number.isNaN(Date.parse(`${attendance_date}T00:00:00Z`)) ||
        new Date(`${attendance_date}T00:00:00Z`).toISOString().slice(0, 10) !== attendance_date) {
      throw this.error("A valid attendance_date in YYYY-MM-DD format is required", 400);
    }
    if (!Array.isArray(records) || records.length === 0 || records.length > 500) {
      throw this.error("Provide between 1 and 500 attendance records", 400);
    }
    const studentIds = new Set();
    for (const record of records) {
      if (!record || typeof record !== "object" || !normalizeId(record.student_id) || !statuses.has(record.status) ||
          (record.remarks !== undefined && record.remarks !== null && typeof record.remarks !== "string")) {
        throw this.error("Each record requires a valid student_id and attendance status", 400);
      }
      const studentId = normalizeId(record.student_id);
      if (studentIds.has(studentId)) throw this.error("Duplicate student in attendance batch", 400);
      studentIds.add(studentId);
    }

    try {
      const created = await this.database.transaction(async (transaction) => {
        const enrollments = await this.enrollmentModel.findAll({
          where: {
            student_id: { [Op.in]: [...studentIds] }, org_unit_id, academic_session_id,
            class_id, section_id, status: "Active",
          },
          attributes: ["student_id"],
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        const enrolled = new Set(enrollments.map((entry) => normalizeId(entry.student_id)));
        const missing = [...studentIds].filter((id) => !enrolled.has(id));
        if (missing.length) {
          throw this.error(`Students without an active matching enrollment: ${missing.join(", ")}`, 400);
        }
        const rows = await this.attendanceModel.bulkCreate(records.map((record) => ({
          student_id: normalizeId(record.student_id), org_unit_id, academic_session_id, class_id,
          section_id, attendance_date, status: record.status, remarks: record.remarks, marked_by: req.user.id,
        })), { transaction, returning: true });
        await this.auditModel.bulkCreate(rows.map((row) => ({
          user_id: req.user.id,
          org_unit_id,
          action: "ATTENDANCE_CREATED",
          entity_type: "attendance",
          entity_id: row.id,
          new_values: row.toJSON(),
          ip_address: req.ip,
        })), { transaction });
        return rows;
      });
      return created;
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw this.error("Attendance already exists for a student, institute and date", 409);
      }
      throw error;
    }
  }
}
