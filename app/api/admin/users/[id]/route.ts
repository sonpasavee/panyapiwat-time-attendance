
import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import {
  deleteAdminUserController,
  getAdminUserController,
  updateAdminUserController,
} from "@/controllers/users.controller";

type Context = RouteParams<{ id: string }>;

export function GET(request: NextRequest, context: Context) {
  return getAdminUserController(request, context);
}

export function PATCH(request: NextRequest, context: Context) {
  return updateAdminUserController(request, context);
}

export function DELETE(request: NextRequest, context: Context) {
  return deleteAdminUserController(request, context);
}
