import { DataTypes } from "sequelize";
export function defineTeacherAssignment(sequelize) {
  return sequelize.define("teacher_assignments", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    teacher_id: { type: DataTypes.UUID, allowNull: false },
    academic_session_id: { type: DataTypes.UUID, allowNull: false },
    org_unit_id: { type: DataTypes.UUID, allowNull: false },
    class_id: { type: DataTypes.UUID, allowNull: false },
    section_id: { type: DataTypes.UUID, allowNull: false },
    subject_id: { type: DataTypes.UUID, allowNull: false },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "teacher_assignments", timestamps: false });
}
