import { DataTypes } from "sequelize";
export function defineAcademicSession(sequelize) {
  return sequelize.define("academic_sessions", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false, unique: true },
    start_date: { type: DataTypes.DATEONLY, allowNull: false },
    end_date: { type: DataTypes.DATEONLY, allowNull: false },
    active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "academic_sessions", timestamps: false });
}
