import type { NextRequest } from "next/server";
import { getMyMonthlySummaryController } from "@/controllers/attendance.controller";

export function GET(request: NextRequest) {
  return getMyMonthlySummaryController(request);
}
