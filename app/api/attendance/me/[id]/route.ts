import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { getMyAttendanceByIdController } from "@/controllers/attendance.controller";

export function GET(
  request: NextRequest,
  context: RouteParams<{ id: string }>,
) {
  return getMyAttendanceByIdController(request, context);
}
