import { DataTypes } from "sequelize";

export function defineUserRole(sequelize) {
  return sequelize.define("user_roles", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    role_id: { type: DataTypes.UUID, allowNull: false },
    org_unit_id: { type: DataTypes.UUID },
    assigned_at: { type: DataTypes.DATE },
  }, { tableName: "user_roles", timestamps: false });
}
