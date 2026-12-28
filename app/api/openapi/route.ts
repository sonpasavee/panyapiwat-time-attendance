import { getOpenApiSpecificationController } from "@/controllers/openapi.controller";

export function GET() {
  return getOpenApiSpecificationController();
}
