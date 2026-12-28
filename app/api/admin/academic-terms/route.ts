import type { NextRequest } from "next/server";
import { createAcademicTermController } from "@/controllers/academic-terms.controller";

export function POST(request: NextRequest) {
  return createAcademicTermController(request);
}
