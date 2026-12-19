import { DataTypes } from "sequelize";
export function defineAuditLog(sequelize) {
  return sequelize.define("audit_logs", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT },
    org_unit_id: { type: DataTypes.BIGINT },
    action: { type: DataTypes.STRING, allowNull: false },
    entity_type: { type: DataTypes.STRING, allowNull: false },
    entity_id: { type: DataTypes.BIGINT },
    old_values: { type: DataTypes.JSONB },
    new_values: { type: DataTypes.JSONB },
    ip_address: { type: DataTypes.INET },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "audit_logs", timestamps: false });
}
