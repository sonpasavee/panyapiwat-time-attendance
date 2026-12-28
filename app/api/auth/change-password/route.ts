import type { NextRequest } from "next/server";
import { changePasswordController } from "@/controllers/auth.controller";

export function POST(request: NextRequest) {
  return changePasswordController(request);
}
