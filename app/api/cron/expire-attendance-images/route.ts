import type { NextRequest } from "next/server";
import { expireAttendanceImagesController } from "@/controllers/cron.controller";

export const maxDuration = 60;

export function GET(request: NextRequest) {
  return expireAttendanceImagesController(request);
}
