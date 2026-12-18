import "dotenv/config";

function getEnv(name, fallback = "") {
  return process.env[name] || fallback;
}

function getNumberEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

export const Config = Object.freeze({
  port: getNumberEnv("PORT", 4000),
  swagger: Object.freeze({
    enabled: getEnv("SWAGGER_ENABLED", "true") === "true",
    path: getEnv("SWAGGER_PATH", "/api-docs"),
  }),
  database: Object.freeze({
    dialect: "postgres",
    host: getEnv("DB_HOST", "127.0.0.1"),
    port: getNumberEnv("DB_PORT", 5432),
    name: getEnv("DB_NAME", "college_eattendance"),
    testName: getEnv("DB_NAME_TEST", "college_eattendance_test"),
    username: getEnv("DB_USER", "postgres"),
    password: getEnv("DB_PASSWORD", ""),
    logging: false,
  }),
});
