import { DataTypes } from "sequelize";

export function defineRefreshToken(sequelize) {
  return sequelize.define("refresh_tokens", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT, allowNull: false },
    token_hash: { type: DataTypes.TEXT, allowNull: false },
    token_family_id: { type: DataTypes.UUID, allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    revoked_at: { type: DataTypes.DATE },
    replaced_by_token_id: { type: DataTypes.BIGINT },
    created_at: { type: DataTypes.DATE },
    last_used_at: { type: DataTypes.DATE },
  }, { tableName: "refresh_tokens", timestamps: false });
}
