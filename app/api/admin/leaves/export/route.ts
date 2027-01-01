import type { NextRequest } from "next/server";
import { exportAdminLeavesController } from "@/controllers/exports.controller";

export function GET(request: NextRequest) {
  return exportAdminLeavesController(request);
}
