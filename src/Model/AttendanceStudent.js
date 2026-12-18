import { DataTypes } from "sequelize";

export function defineAttendanceStudent(sequelize) {
  return sequelize.define(
    "AttendanceStudent",
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      studentCode: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
    },
    {
      tableName: "AttendanceStudents",
      timestamps: true,
    },
  );
}
