import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { updateAcademicTermController } from "@/controllers/academic-terms.controller";

export function PATCH(
  request: NextRequest,
  context: RouteParams<{ termId: string }>,
) {
  return updateAcademicTermController(request, context);
}
