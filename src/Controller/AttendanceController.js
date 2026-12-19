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
}
