import type { NextRequest } from "next/server";
import { listMyAttendanceController } from "@/controllers/attendance.controller";

export function GET(request: NextRequest) {
  return listMyAttendanceController(request);
}
