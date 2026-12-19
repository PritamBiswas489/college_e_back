import { DataTypes } from "sequelize";

export function defineStaffAttendance(sequelize) {
  return sequelize.define("staff_attendance", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT, allowNull: false },
    org_unit_id: { type: DataTypes.BIGINT, allowNull: false },
    attendance_date: { type: DataTypes.DATEONLY, allowNull: false },
    latitude: { type: DataTypes.DOUBLE, allowNull: false },
    longitude: { type: DataTypes.DOUBLE, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false },
  }, { tableName: "staff_attendance", timestamps: false });
}
