import { DataTypes } from "sequelize";
export function defineAttendance(sequelize) {
  return sequelize.define("attendance", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.BIGINT, allowNull: false },
    org_unit_id: { type: DataTypes.BIGINT, allowNull: false },
    academic_session_id: { type: DataTypes.BIGINT, allowNull: false },
    class_id: { type: DataTypes.BIGINT, allowNull: false },
    section_id: { type: DataTypes.BIGINT, allowNull: false },
    attendance_date: { type: DataTypes.DATEONLY, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false },
    marked_by: { type: DataTypes.BIGINT },
    remarks: { type: DataTypes.TEXT },
    created_at: { type: DataTypes.DATE },
    updated_at: { type: DataTypes.DATE },
  }, { tableName: "attendance", timestamps: false });
}
