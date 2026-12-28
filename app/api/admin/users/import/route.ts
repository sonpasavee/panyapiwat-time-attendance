import type { NextRequest } from "next/server";
import { importAdminUsersController } from "@/controllers/users.controller";

export function POST(request: NextRequest) {
  return importAdminUsersController(request);
}
