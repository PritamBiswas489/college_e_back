import { ResourceService } from "./ResourceService.js";
import { Op, QueryTypes, UniqueConstraintError } from "sequelize";
import { sequelize, Attendance, OrgUnit, StudentEnrollment, AuditLog } from "../libs/sequelize.js";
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

  // Validates an attendance batch body and returns normalized IDs, the date, the records and the student IDs.
  parseBatch(req) {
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
    return { org_unit_id, academic_session_id, class_id, section_id, attendance_date, records, studentIds };
  }

  // Roster for marking attendance: every active enrollment in the class and section, with today's status when already marked.
  // When the caller has exactly one institute in scope (Institute Admin, Teacher), that institute is used if org_unit_id is omitted.
  async getAttendanceSheet(req) {
    const { academic_session_id, class_id, section_id, attendance_date, student_id } = req.query;
    if (![academic_session_id, class_id, section_id].every((value) => normalizeId(value))) {
      throw this.error("Academic session, class and section are required", 400);
    }
    if (typeof attendance_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(attendance_date)) {
      throw this.error("A valid attendance_date in YYYY-MM-DD format is required", 400);
    }
    let org_unit_id = normalizeId(req.query.org_unit_id);
    if (org_unit_id) {
      if (!req.organizationIds.some((id) => normalizeId(id) === org_unit_id)) throw this.error("Organization unit outside scope", 403);
    } else {
      const institutes = await OrgUnit.findAll({ where: { id: { [Op.in]: req.organizationIds }, type: "INSTITUTE" }, attributes: ["id"], raw: true });
      if (institutes.length !== 1) throw this.error("Select an institute to mark attendance", 400);
      org_unit_id = normalizeId(institutes[0].id);
    }
    const replacements = {
      org_unit_id, academic_session_id: normalizeId(academic_session_id), class_id: normalizeId(class_id),
      section_id: normalizeId(section_id), attendance_date,
    };
    let studentFilter = "";
    if (normalizeId(student_id)) {
      studentFilter = "AND se.student_id = :student_id";
      replacements.student_id = normalizeId(student_id);
    }
    const rows = await sequelize.query(`
      SELECT
        se.student_id,
        se.roll_number,
        s.full_name AS student_name,
        s.admission_number,
        a.id AS attendance_id,
        a.status,
        a.remarks
      FROM student_enrollments AS se
      INNER JOIN students AS s ON s.id = se.student_id
      LEFT JOIN attendance AS a
        ON a.student_id = se.student_id AND a.org_unit_id = se.org_unit_id AND a.attendance_date = :attendance_date
      WHERE se.org_unit_id = :org_unit_id
        AND se.academic_session_id = :academic_session_id
        AND se.class_id = :class_id
        AND se.section_id = :section_id
        AND se.status = 'Active'
        ${studentFilter}
      ORDER BY se.roll_number ASC NULLS LAST, s.full_name ASC
    `, { replacements, type: QueryTypes.SELECT });
    return {
      success: true,
      data: rows,
      context: { ...replacements, org_unit_id },
    };
  }

  // Saves a marked roster: existing rows for the date are updated, missing ones are created, in one transaction.
  async markAttendance(req) {
    const batch = this.parseBatch(req);
    const { org_unit_id, academic_session_id, class_id, section_id, attendance_date, records, studentIds } = batch;
    try {
      return await this.database.transaction(async (transaction) => {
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
        const existing = await this.attendanceModel.findAll({
          where: { org_unit_id, attendance_date, student_id: { [Op.in]: [...studentIds] } },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        const existingByStudent = new Map(existing.map((row) => [normalizeId(row.student_id), row]));
        const toCreate = [];
        for (const record of records) {
          const studentId = normalizeId(record.student_id);
          const row = existingByStudent.get(studentId);
          if (!row) {
            toCreate.push({
              student_id: studentId, org_unit_id, academic_session_id, class_id, section_id, attendance_date,
              status: record.status, remarks: record.remarks ?? null, marked_by: req.user.id,
            });
            continue;
          }
          const oldValues = row.toJSON();
          const changes = { status: record.status, marked_by: req.user.id };
          if (record.remarks !== undefined) changes.remarks = record.remarks;
          await row.update(changes, { transaction });
          if (oldValues.status !== row.status || oldValues.remarks !== row.remarks) {
            await this.auditModel.create({
              user_id: req.user.id, org_unit_id, action: "ATTENDANCE_UPDATED", entity_type: "attendance",
              entity_id: row.id, old_values: oldValues, new_values: row.toJSON(), ip_address: req.ip,
            }, { transaction });
          }
        }
        const created = toCreate.length
          ? await this.attendanceModel.bulkCreate(toCreate, { transaction, returning: true })
          : [];
        if (created.length) {
          await this.auditModel.bulkCreate(created.map((row) => ({
            user_id: req.user.id, org_unit_id, action: "ATTENDANCE_CREATED", entity_type: "attendance",
            entity_id: row.id, new_values: row.toJSON(), ip_address: req.ip,
          })), { transaction });
        }
        return { created: created.length, updated: records.length - created.length };
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw this.error("Attendance already exists for a student, institute and date", 409);
      }
      throw error;
    }
  }

  async createBulkAttendance(req) {
    const { org_unit_id, academic_session_id, class_id, section_id, attendance_date, records, studentIds } = this.parseBatch(req);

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
