const { Config } = require("../src/config/Config.js");

const baseConfig = {
  dialect: Config.database.dialect,
  host: Config.database.host,
  port: Config.database.port,
  database: Config.database.name,
  username: Config.database.username,
  password: Config.database.password,
  logging: Config.database.logging,
};

module.exports = {
  development: { ...baseConfig },
  test: { ...baseConfig, database: Config.database.testName },
  production: { ...baseConfig },
};

