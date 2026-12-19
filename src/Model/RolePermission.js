import { DataTypes } from "sequelize";

export function defineRolePermission(sequelize) {
  return sequelize.define("role_permissions", {
    role_id: { type: DataTypes.BIGINT, primaryKey: true },
    permission_id: { type: DataTypes.BIGINT, primaryKey: true },
  }, { tableName: "role_permissions", timestamps: false });
}
