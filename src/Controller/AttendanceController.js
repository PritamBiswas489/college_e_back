import { ResourceController } from "./ResourceController.js";

export class AttendanceController extends ResourceController {
  constructor(attendanceService) { super(attendanceService); }

  createBulkAttendance = async (req, res, next) => {
    try {
      const records = await this.resourceService.createBulkAttendance(req);
      res.status(201).json({ success: true, data: records });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };

  getAttendanceSheet = async (req, res, next) => {
    try {
      res.json(await this.resourceService.getAttendanceSheet(req));
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };

  markAttendance = async (req, res, next) => {
    try {
      const result = await this.resourceService.markAttendance(req);
      res.json({ success: true, data: result });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };
}
