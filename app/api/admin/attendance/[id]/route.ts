import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { getAdminAttendanceByIdController } from "@/controllers/attendance.controller";

export function GET(
  request: NextRequest,
  context: RouteParams<{ id: string }>,
) {
  return getAdminAttendanceByIdController(request, context);
}
