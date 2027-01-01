import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { listUserAttendanceController } from "@/controllers/attendance.controller";

export function GET(
  request: NextRequest,
  context: RouteParams<{ userId: string }>,
) {
  return listUserAttendanceController(request, context);
}
