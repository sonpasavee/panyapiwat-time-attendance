
import type { NextRequest } from "next/server";
import {
  getCurrentUserController,
  updateCurrentUserController,
} from "@/controllers/users.controller";

export function GET() {
  return getCurrentUserController();
}

export function PATCH(request: NextRequest) {
  return updateCurrentUserController(request);
}
