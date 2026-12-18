import { DataTypes } from "sequelize";
export function defineAuditLog(sequelize) {
  return sequelize.define("audit_logs", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID },
    org_unit_id: { type: DataTypes.UUID },
    action: { type: DataTypes.STRING, allowNull: false },
    entity_type: { type: DataTypes.STRING, allowNull: false },
    entity_id: { type: DataTypes.UUID },
    old_values: { type: DataTypes.JSONB },
    new_values: { type: DataTypes.JSONB },
    ip_address: { type: DataTypes.INET },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "audit_logs", timestamps: false });
}
