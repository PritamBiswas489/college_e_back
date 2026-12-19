import { DataTypes } from "sequelize";

export function defineUserRole(sequelize) {
  return sequelize.define("user_roles", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT, allowNull: false },
    role_id: { type: DataTypes.BIGINT, allowNull: false },
    org_unit_id: { type: DataTypes.BIGINT },
    assigned_at: { type: DataTypes.DATE },
  }, { tableName: "user_roles", timestamps: false });
}
