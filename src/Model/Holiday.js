import { DataTypes } from "sequelize";
export function defineHoliday(sequelize) {
  return sequelize.define("holidays", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    org_unit_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    holiday_date: { type: DataTypes.DATEONLY, allowNull: false },
    recurring: { type: DataTypes.BOOLEAN, defaultValue: false },
    created_at: { type: DataTypes.DATE },
  }, { tableName: "holidays", timestamps: false });
}
