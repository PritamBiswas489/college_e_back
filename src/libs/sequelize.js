import Sequelize from "sequelize";
import { databaseConfig } from "../config/database.js";
import { defineAttendanceStudent } from "../Model/AttendanceStudent.js";

export const sequelize = new Sequelize(databaseConfig.database, databaseConfig.username, databaseConfig.password, {
  host: databaseConfig.host,
  port: databaseConfig.port,
  dialect: databaseConfig.dialect,
  logging: databaseConfig.logging,
});

export const AttendanceStudent = defineAttendanceStudent(sequelize);
