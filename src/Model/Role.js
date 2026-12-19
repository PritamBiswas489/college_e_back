import { DataTypes } from "sequelize";

export function defineRole(sequelize) {
  return sequelize.define("roles", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false, unique: true },
    level: { type: DataTypes.SMALLINT, allowNull: false },
    description: { type: DataTypes.TEXT },
  }, { tableName: "roles", timestamps: false });
}
