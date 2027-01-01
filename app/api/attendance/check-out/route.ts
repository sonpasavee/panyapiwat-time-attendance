
import type { NextRequest } from "next/server";
import { checkOutController } from "@/controllers/attendance.controller";

export function POST(request: NextRequest) {
  return checkOutController(request);
}
