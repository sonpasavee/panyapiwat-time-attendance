import type { NextRequest } from "next/server";
import { getAdminMoneyTrackerReportController } from "@/controllers/admin-reports.controller";

export function GET(request: NextRequest) {
  return getAdminMoneyTrackerReportController(request);
}
