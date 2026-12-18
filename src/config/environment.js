import "dotenv/config";

export const Environment = Object.freeze({
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || "development-access-secret-change-me",
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || "development-refresh-secret-change-me",
  accessTokenMinutes: Number(process.env.ACCESS_TOKEN_MINUTES || 15),
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 7),
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:8081")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
  cookieSecure: process.env.COOKIE_SECURE === "true",
});
