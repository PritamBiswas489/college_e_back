import { DataTypes } from "sequelize";

export function defineRole(sequelize) {
  return sequelize.define("roles", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    name: { type: DataTypes.STRING, allowNull: false, unique: true },
    level: { type: DataTypes.SMALLINT, allowNull: false },
    description: { type: DataTypes.TEXT },
  }, { tableName: "roles", timestamps: false });
}
