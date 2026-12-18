export class HealthService {
  getStatus() {
    return {
      status: "ok",
      application: "backCollegeEAttendance",
    };
  }
}
