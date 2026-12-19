import Sequelize from "sequelize";
import { databaseConfig } from "../config/database.js";
import { defineAttendanceStudent } from "../Model/AttendanceStudent.js";
import { defineOrgUnit } from "../Model/OrgUnit.js";
import { defineUser } from "../Model/User.js";
import { defineRole } from "../Model/Role.js";
import { definePermission } from "../Model/Permission.js";
import { defineRolePermission } from "../Model/RolePermission.js";
import { defineUserRole } from "../Model/UserRole.js";
import { defineUserProfile } from "../Model/UserProfile.js";
import { defineRefreshToken } from "../Model/RefreshToken.js";
import { defineAcademicSession } from "../Model/AcademicSession.js";
import { defineClass } from "../Model/Class.js";
import { defineSection } from "../Model/Section.js";
import { defineSubject } from "../Model/Subject.js";
import { defineTeacherAssignment } from "../Model/TeacherAssignment.js";
import { defineStudent } from "../Model/Student.js";
import { defineStudentEnrollment } from "../Model/StudentEnrollment.js";
import { defineAttendance } from "../Model/Attendance.js";
import { defineHoliday } from "../Model/Holiday.js";
import { defineAuditLog } from "../Model/AuditLog.js";
import { defineStaffAttendance } from "../Model/StaffAttendance.js";

export const sequelize = new Sequelize(
  databaseConfig.database,
  databaseConfig.username,
  databaseConfig.password,
  {
    host: databaseConfig.host,
    port: databaseConfig.port,
    dialect: databaseConfig.dialect,
    logging: databaseConfig.logging,
  }
);

export const AttendanceStudent = defineAttendanceStudent(sequelize);
export const OrgUnit = defineOrgUnit(sequelize);
export const User = defineUser(sequelize);
export const Role = defineRole(sequelize);
export const Permission = definePermission(sequelize);
export const RolePermission = defineRolePermission(sequelize);
export const UserRole = defineUserRole(sequelize);
export const UserProfile = defineUserProfile(sequelize);
export const RefreshToken = defineRefreshToken(sequelize);
export const AcademicSession = defineAcademicSession(sequelize);
export const ClassModel = defineClass(sequelize);
export const Section = defineSection(sequelize);
export const Subject = defineSubject(sequelize);
export const TeacherAssignment = defineTeacherAssignment(sequelize);
export const Student = defineStudent(sequelize);
export const StudentEnrollment = defineStudentEnrollment(sequelize);
export const Attendance = defineAttendance(sequelize);
export const Holiday = defineHoliday(sequelize);
export const AuditLog = defineAuditLog(sequelize);
export const StaffAttendance = defineStaffAttendance(sequelize);
