import type { NextRequest } from "next/server";
import { exportAdminReportController } from "@/controllers/exports.controller";

export function GET(request: NextRequest) {
  return exportAdminReportController(request);
}
