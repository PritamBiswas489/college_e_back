export class AuthController {
  constructor(authService) {
    this.authService = authService;
  }

  login = async (req, res, next) => {
    try {
      const result = await this.authService.login(req.body, req);
      this.authService.setRefreshCookie(res, result.refreshToken);
      res.json({
        success: true,
        message: "Login successful",
        data: {
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
          expiresIn: result.expiresIn,
          roles: result.roles,
          mustChangePassword: result.mustChangePassword,
        },
      });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };

  refreshToken = async (req, res, next) => {
    try {
      const token = req.get("X-Refresh-Token") || req.body?.refreshToken || req.cookies?.refreshToken;
      const result = await this.authService.refreshToken(token);
      this.authService.setRefreshCookie(res, result.refreshToken);
      res.json({ success: true, message: "Token refreshed successfully", data: result });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };

  logout = async (req, res, next) => {
    try {
      await this.authService.logout(req);
      res.clearCookie("refreshToken");
      res.json({ success: true, message: "Logged out successfully", data: null });
    } catch (error) { next(error); }
  };

  logoutAll = async (req, res, next) => {
    try {
      await this.authService.logoutAll(req);
      res.clearCookie("refreshToken");
      res.json({ success: true, message: "All sessions revoked", data: null });
    } catch (error) { next(error); }
  };

  me = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.authService.getMe(req.user.id) });
    } catch (error) { next(error); }
  };

  changePassword = async (req, res, next) => {
    try {
      await this.authService.changePassword(req.user.id, req.body);
      res.json({ success: true, message: "Password changed successfully", data: null });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };

  forgotPassword = async (req, res) => {
    res.json({ success: true, message: "If the account exists, password reset instructions will be sent", data: null });
  };

  resetPassword = async (req, res, next) => {
    try {
      await this.authService.resetPassword(req.body);
      res.json({ success: true, message: "Password reset successfully", data: null });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };

  sessions = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.authService.getSessions(req.user.id) });
    } catch (error) { next(error); }
  };

  revokeSession = async (req, res, next) => {
    try {
      const revoked = await this.authService.revokeSession(req.user.id, req.params.id);
      if (!revoked) return res.status(404).json({ success: false, message: "Session not found" });
      res.json({ success: true, message: "Session revoked", data: null });
    } catch (error) { next(error); }
  };
}
