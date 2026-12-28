
import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { changeAdminUserRoleController } from "@/controllers/users.controller";

export function PATCH(
  request: NextRequest,
  context: RouteParams<{ id: string }>,
) {
  return changeAdminUserRoleController(request, context);
}
