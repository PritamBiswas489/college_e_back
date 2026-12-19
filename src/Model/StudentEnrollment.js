import { DataTypes } from "sequelize";
export function defineStudentEnrollment(sequelize) {
  return sequelize.define("student_enrollments", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.BIGINT, allowNull: false },
    academic_session_id: { type: DataTypes.BIGINT, allowNull: false },
    org_unit_id: { type: DataTypes.BIGINT, allowNull: false },
    class_id: { type: DataTypes.BIGINT, allowNull: false },
    section_id: { type: DataTypes.BIGINT, allowNull: false },
    roll_number: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING, defaultValue: "Active" },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "student_enrollments", timestamps: false });
}
