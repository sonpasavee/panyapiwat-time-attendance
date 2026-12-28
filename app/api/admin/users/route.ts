import type { NextRequest } from "next/server";
import {
  createAdminUserController,
  listAdminUsersController,
} from "@/controllers/users.controller";

export function GET(request: NextRequest) {
  return listAdminUsersController(request);
}

export function POST(request: NextRequest) {
  return createAdminUserController(request);
}
