import type { NextRequest } from "next/server";
import { listAdminLeavesController } from "@/controllers/leaves.controller";

export function GET(request: NextRequest) {
  return listAdminLeavesController(request);
}
