import { Config } from "./Config.js";

export const databaseConfig = {
  dialect: Config.database.dialect,
  host: Config.database.host,
  port: Config.database.port,
  database: Config.database.name,
  username: Config.database.username,
  password: Config.database.password,
  logging: Config.database.logging,
};
