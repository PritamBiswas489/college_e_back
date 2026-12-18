import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { Environment } from "../config/environment.js";

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function signAccessToken(userId, sessionId) {
  return jwt.sign(
    { sub: userId, sid: sessionId, type: "access" },
    Environment.jwtAccessSecret,
    { expiresIn: `${Environment.accessTokenMinutes}m` }
  );
}

export function signRefreshToken(userId, sessionId, familyId) {
  return jwt.sign(
    { sub: userId, sid: sessionId, fid: familyId, type: "refresh" },
    Environment.jwtRefreshSecret,
    { expiresIn: `${Environment.refreshTokenDays}d` }
  );
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, Environment.jwtAccessSecret);
  if (payload.type !== "access") throw new Error("Invalid access token");
  return payload;
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, Environment.jwtRefreshSecret);
  if (payload.type !== "refresh") throw new Error("Invalid refresh token");
  return payload;
}
