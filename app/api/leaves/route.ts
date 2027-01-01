import type { NextRequest } from "next/server";
import {
  createMyLeaveController,
  listMyLeavesController,
} from "@/controllers/leaves.controller";

export function POST(request: NextRequest) {
  return createMyLeaveController(request);
}

export function GET(request: NextRequest) {
  return listMyLeavesController(request);
}
