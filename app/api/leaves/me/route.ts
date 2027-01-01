import type { NextRequest } from "next/server";
import { listMyLeavesController } from "@/controllers/leaves.controller";

export function GET(request: NextRequest) {
  return listMyLeavesController(request);
}
