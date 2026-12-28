import type { NextRequest } from "next/server";
import { logoutController } from "@/controllers/auth.controller";

export function POST(request: NextRequest) {
  return logoutController(request);
}
