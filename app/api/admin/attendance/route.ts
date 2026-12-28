
import type { NextRequest } from "next/server";
import { listAdminAttendanceController } from "@/controllers/attendance.controller";

export function GET(request: NextRequest) {
  return listAdminAttendanceController(request);
}
