import { DataTypes } from "sequelize";
export function defineHoliday(sequelize) {
  return sequelize.define("holidays", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    org_unit_id: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    holiday_date: { type: DataTypes.DATEONLY, allowNull: false },
    recurring: { type: DataTypes.BOOLEAN, defaultValue: false },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "holidays", timestamps: false });
}
