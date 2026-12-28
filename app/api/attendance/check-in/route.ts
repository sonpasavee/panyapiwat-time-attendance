
import type { NextRequest } from "next/server";
import { checkInController } from "@/controllers/attendance.controller";

export function POST(request: NextRequest) {
  return checkInController(request);
}
