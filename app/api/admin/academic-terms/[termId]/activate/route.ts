import type { NextRequest } from "next/server";
import type { RouteParams } from "@/controllers/controller-types";
import { activateAcademicTermController } from "@/controllers/academic-terms.controller";

export function POST(
  request: NextRequest,
  context: RouteParams<{ termId: string }>,
) {
  return activateAcademicTermController(request, context);
}
