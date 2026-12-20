export class ResourceController {
  constructor(resourceService) {
    this.resourceService = resourceService;

    const methods = [
      "createDistrict","listDistricts","getDistrict","updateDistrict","createCircle","listCircles","updateCircle",
      "createInstitute","listInstitutes","updateInstitute","listUsers","createUser","getUser","updateUser","updateUserStatus","deleteUser",
      "listAcademicOrganizations","listAcademicStaff","listAcademicSessions","createAcademicSession","updateAcademicSession","deleteAcademicSession",
      "listClasses","createClass","updateClass","deleteClass","listSections","createSection","updateSection","deleteSection",
      "listSubjects","createSubject","updateSubject","deleteSubject","listTeacherAssignments","createTeacherAssignment","updateTeacherAssignment","deleteTeacherAssignment",
      "listStudents","createStudent","getStudent","updateStudent","updateStudentStatus","enrollStudent","listEnrollments",
      "createAttendance","listAttendance","attendanceSummary","attendanceByStudent","attendanceByClass","attendanceByDate","getAttendance","updateAttendance",
      "listHolidays","createHoliday","updateHoliday","deleteHoliday","dashboardReport","attendanceReport","studentAttendanceReport",
      "teacherAttendanceReport","studentAttendanceCount","teacherAttendanceCount","instituteSummary","districtSummary","circleSummary","exportReport"
    ];
    for (const method of methods) {
      this[method] = async (req, res, next) => {
        try {
          const result = await this.resourceService[method](req);
          if (result?.download) {
            res.setHeader("Content-Type", "text/csv");
            res.setHeader("Content-Disposition", 'attachment; filename="attendance-report.csv"');
            return res.send(result.download);
          }
          const statusCode = result?.statusCode || (req.method === "POST" ? 201 : 200);
          const body = result?.body === undefined ? result : result.body;
          res.status(statusCode).json(body);
        } catch (error) {
          if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
          next(error);
        }
      };
    }
  }
}
