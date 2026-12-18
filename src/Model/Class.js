import { DataTypes } from "sequelize";
export function defineClass(sequelize) {
  return sequelize.define("classes", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    academic_session_id: { type: DataTypes.UUID, allowNull: false },
    org_unit_id: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    level: { type: DataTypes.SMALLINT, allowNull: false },
    active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "classes", timestamps: false });
}
