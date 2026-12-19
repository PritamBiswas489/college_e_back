import { DataTypes } from "sequelize";
export function defineSubject(sequelize) {
  return sequelize.define("subjects", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    org_unit_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    code: { type: DataTypes.STRING, allowNull: false },
    active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "subjects", timestamps: false });
}
