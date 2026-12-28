
import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import {
  deleteMyLeaveController,
  getMyLeaveController,
  updateMyLeaveController,
} from "@/controllers/leaves.controller";

type Context = RouteParams<{ id: string }>;

export function GET(request: NextRequest, context: Context) {
  return getMyLeaveController(request, context);
}

export function PATCH(request: NextRequest, context: Context) {
  return updateMyLeaveController(request, context);
}

export function DELETE(request: NextRequest, context: Context) {
  return deleteMyLeaveController(request, context);
}
