
import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { resetAdminUserPasswordController } from "@/controllers/users.controller";

export function POST(
  request: NextRequest,
  context: RouteParams<{ id: string }>,
) {
  return resetAdminUserPasswordController(request, context);
}
