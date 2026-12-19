import { DataTypes } from "sequelize";
export function defineSection(sequelize) {
  return sequelize.define("sections", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    class_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    room: { type: DataTypes.STRING },
    active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "sections", timestamps: false });
}
