import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { getAdminStudentMoodStatsController } from "@/controllers/attendance.controller";

export function GET(request: NextRequest, context: RouteParams<{ id: string }>) {
  return getAdminStudentMoodStatsController(request, {
    params: context.params.then(({ id }) => ({ userId: id })),
  });
}
