
import type { NextRequest } from "next/server";
import { getMyMoneyReportController } from "@/controllers/money-tracker.controller";

export function GET(request: NextRequest) {
  return getMyMoneyReportController(request);
}
