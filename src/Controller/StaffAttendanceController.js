export class StaffAttendanceController {
  constructor(service) {
    this.service = service;
  }

  listInstitutes = async (req, res, next) => {
    try {
      res.json({ success: true, data: await this.service.listInstitutes(req.user.id) });
    } catch (error) {
      next(error);
    }
  };

  create = async (req, res, next) => {
    try {
      const attendance = await this.service.create(req.user.id, req.body);
      res.status(201).json({ success: true, data: attendance });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
      next(error);
    }
  };
}
