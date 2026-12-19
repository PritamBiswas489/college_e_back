import bcrypt from "bcrypt";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { Op } from "sequelize";
import {
  sequelize,
  User,
  UserRole,
  Role,
  UserProfile,
  RefreshToken,
  AuditLog,
} from "../libs/sequelize.js";
import { Environment } from "../config/environment.js";
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/tokens.js";

export class AuthService {
  setRefreshCookie(res, refreshToken) {
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: Environment.cookieSecure,
      sameSite: "strict",
      maxAge: Environment.refreshTokenDays * 24 * 60 * 60 * 1000,
    });
  }

  error(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
  }

  async getRoles(userId) {
    const assignments = await UserRole.findAll({ where: { user_id: userId }, raw: true });
    const names = [];
    for (const assignment of assignments) {
      const role = await Role.findByPk(assignment.role_id);
      if (role) names.push(role.name);
    }
    return names;
  }

  async nextSessionId(transaction) {
    const [rows] = await sequelize.query(
      "SELECT nextval(pg_get_serial_sequence('refresh_tokens', 'id'))::text AS id",
      { transaction }
    );
    return rows[0].id;
  }

  async login(body, request) {
    const email = body.email?.toLowerCase().trim();
    if (!email || !body.password) throw this.error("Email and password are required", 400);
    const user = await User.findOne({ where: { email } });
    if (!user || !user.active || !(await bcrypt.compare(body.password, user.password_hash))) {
      await AuditLog.create({ action: "FAILED_LOGIN", entity_type: "auth", new_values: { email }, ip_address: request.ip }).catch(() => null);
      throw this.error("Invalid credentials", 401);
    }

    const pair = await sequelize.transaction(async (transaction) => {
      const sessionId = await this.nextSessionId(transaction);
      const familyId = crypto.randomUUID();
      const refreshToken = signRefreshToken(user.id, sessionId, familyId);
      await RefreshToken.create({
        id: sessionId,
        user_id: user.id,
        token_hash: hashToken(refreshToken),
        token_family_id: familyId,
        expires_at: new Date(Date.now() + Environment.refreshTokenDays * 24 * 60 * 60 * 1000),
      }, { transaction });
      return { accessToken: signAccessToken(user.id, sessionId), refreshToken };
    });
    await AuditLog.create({ user_id: user.id, action: "LOGIN", entity_type: "auth", new_values: { sessionCreated: true }, ip_address: request.ip }).catch(() => null);
    return {
      ...pair,
      expiresIn: Environment.accessTokenMinutes * 60,
      roles: await this.getRoles(user.id),
      mustChangePassword: user.must_change_password,
    };
  }

  async refreshToken(refreshToken) {
    if (!refreshToken) throw this.error("Refresh token is required", 401);
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch (error) {
      throw this.error("Invalid or expired refresh token", 401);
    }
    const oldSession = await RefreshToken.findByPk(payload.sid);
    if (!oldSession) throw this.error("Session not found", 401);

    if (hashToken(refreshToken) !== oldSession.token_hash) {
      await RefreshToken.update(
        { revoked_at: new Date() },
        { where: { token_family_id: oldSession.token_family_id, revoked_at: { [Op.is]: null } } }
      );
      throw this.error("Refresh token reuse detected; session family revoked", 401);
    }
    if (oldSession.revoked_at || oldSession.expires_at <= new Date()) {
      throw this.error("Refresh session is revoked or expired", 401);
    }
    const user = await User.findByPk(payload.sub);
    if (!user || !user.active) throw this.error("User is inactive", 401);

    return sequelize.transaction(async (transaction) => {
      const sessionId = await this.nextSessionId(transaction);
      const newRefreshToken = signRefreshToken(user.id, sessionId, oldSession.token_family_id);
      const newSession = await RefreshToken.create({
        id: sessionId,
        user_id: user.id,
        token_hash: hashToken(newRefreshToken),
        token_family_id: oldSession.token_family_id,
        expires_at: new Date(Date.now() + Environment.refreshTokenDays * 24 * 60 * 60 * 1000),
      }, { transaction });
      await oldSession.update({
        revoked_at: new Date(),
        replaced_by_token_id: newSession.id,
        last_used_at: new Date(),
      }, { transaction });
      return {
        accessToken: signAccessToken(user.id, sessionId),
        refreshToken: newRefreshToken,
        expiresIn: Environment.accessTokenMinutes * 60,
        mustChangePassword: user.must_change_password,
      };
    });
  }

  async logout(request) {
    await request.session.update({ revoked_at: new Date(), last_used_at: new Date() });
    await AuditLog.create({ user_id: request.user.id, action: "LOGOUT", entity_type: "auth", ip_address: request.ip }).catch(() => null);
  }

  async logoutAll(request) {
    await RefreshToken.update({ revoked_at: new Date() }, {
      where: { user_id: request.user.id, revoked_at: { [Op.is]: null } },
    });
  }

  async getMe(userId) {
    const [user, profile, roles, assignments, [permissions]] = await Promise.all([
      User.findByPk(userId, { attributes: { exclude: ["password_hash"] } }),
      UserProfile.findOne({ where: { user_id: userId }, raw: true }),
      this.getRoles(userId),
      UserRole.findAll({ where: { user_id: userId }, attributes: ["role_id", "org_unit_id"], raw: true }),
      sequelize.query(
        `SELECT DISTINCT r.name AS role_name, p.code
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id
         JOIN role_permissions rp ON rp.role_id = ur.role_id
         JOIN permissions p ON p.id = rp.permission_id
         WHERE ur.user_id = :userId
         ORDER BY p.code`,
        { replacements: { userId } }
      ),
    ]);
    return {
      user: user?.toJSON(),
      mustChangePassword: user?.must_change_password,
      profile,
      roles,
      roleAssignments: assignments,
      permissions: [...new Set(permissions.map((permission) => permission.code))],
      rolePermissions: permissions.map((permission) => ({ role: permission.role_name, permission: permission.code })),
    };
  }

  async changePassword(userId, body) {
    const { currentPassword, newPassword } = body;
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      throw this.error("Current password and an 8-character new password are required", 400);
    }
    const user = await User.findByPk(userId);
    if (!(await bcrypt.compare(currentPassword, user.password_hash))) throw this.error("Current password is incorrect", 400);
    await user.update({
      password_hash: await bcrypt.hash(newPassword, 12),
      must_change_password: false,
      updated_at: new Date(),
    });
    await RefreshToken.update({ revoked_at: new Date() }, { where: { user_id: userId, revoked_at: { [Op.is]: null } } });
    await AuditLog.create({ user_id: userId, action: "PASSWORD_CHANGED", entity_type: "auth" }).catch(() => null);
  }

  async resetPassword(body) {
    const { token, newPassword } = body;
    if (!token || !newPassword || newPassword.length < 8) throw this.error("Reset token and a valid new password are required", 400);
    try {
      const payload = jwt.verify(token, Environment.jwtAccessSecret);
      if (payload.type !== "password-reset") throw new Error();
      await User.update({
        password_hash: await bcrypt.hash(newPassword, 12),
        must_change_password: false,
        updated_at: new Date(),
      }, { where: { id: payload.sub } });
    } catch {
      throw this.error("Invalid or expired reset token", 400);
    }
  }

  async getSessions(userId) {
    return RefreshToken.findAll({
      where: { user_id: userId, revoked_at: { [Op.is]: null }, expires_at: { [Op.gt]: new Date() } },
      attributes: ["id", "created_at", "last_used_at", "expires_at"],
      order: [["created_at", "DESC"]],
    });
  }

  async revokeSession(userId, sessionId) {
    const [count] = await RefreshToken.update(
      { revoked_at: new Date() },
      { where: { id: sessionId, user_id: userId, revoked_at: { [Op.is]: null } } }
    );
    if (count) await AuditLog.create({ user_id: userId, action: "SESSION_REVOKED", entity_type: "refresh_token", entity_id: sessionId }).catch(() => null);
    return count;
  }
}
