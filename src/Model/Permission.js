import { DataTypes } from "sequelize";

export function definePermission(sequelize) {
  return sequelize.define("permissions", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    code: { type: DataTypes.STRING, allowNull: false, unique: true },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT },
  }, { tableName: "permissions", timestamps: false });
}
