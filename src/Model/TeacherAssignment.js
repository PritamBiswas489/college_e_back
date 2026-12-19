import { DataTypes } from "sequelize";
export function defineTeacherAssignment(sequelize) {
  return sequelize.define("teacher_assignments", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    teacher_id: { type: DataTypes.BIGINT, allowNull: false },
    academic_session_id: { type: DataTypes.BIGINT, allowNull: false },
    org_unit_id: { type: DataTypes.BIGINT, allowNull: false },
    class_id: { type: DataTypes.BIGINT, allowNull: false },
    section_id: { type: DataTypes.BIGINT, allowNull: false },
    subject_id: { type: DataTypes.BIGINT, allowNull: false },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "teacher_assignments", timestamps: false });
}
