import jwt from "jsonwebtoken";
import { Op } from "sequelize";
import { User, UserRole, Role, RefreshToken } from "../libs/sequelize.js";
import { verifyAccessToken } from "../utils/tokens.js";

export async function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: "Authentication required" });

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findByPk(payload.sub);
    if (!user || !user.active) return res.status(401).json({ success: false, message: "User is inactive or unavailable" });

    const assignments = await UserRole.findAll({
      where: { user_id: user.id },
      include: [{ model: Role, attributes: ["name", "level"] }],
    }).catch(() => null);

    let roles = [];
    if (assignments) {
      roles = assignments.map((assignment) => assignment.Role?.name).filter(Boolean);
    } else {
      const rows = await UserRole.findAll({ where: { user_id: user.id }, raw: true });
      for (const row of rows) {
        const role = await Role.findByPk(row.role_id);
        if (role) roles.push(role.name);
      }
    }

    const session = await RefreshToken.findOne({
      where: { id: payload.sid, user_id: user.id, revoked_at: { [Op.is]: null } },
    });
    if (!session || session.expires_at <= new Date()) {
      return res.status(401).json({ success: false, message: "Session is invalid or expired" });
    }

    req.user = user.toJSON();
    req.user.roles = roles;
    req.session = session;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ success: false, message: "Invalid or expired access token" });
    }
    next(error);
  }
}
