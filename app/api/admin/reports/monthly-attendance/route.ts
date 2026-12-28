import type { NextRequest } from "next/server";
import { getAdminMonthlyAttendanceReportController } from "@/controllers/admin-reports.controller";

export function GET(request: NextRequest) {
  return getAdminMonthlyAttendanceReportController(request);
}
