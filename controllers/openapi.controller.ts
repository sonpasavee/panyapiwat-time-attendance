import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Controller } from "@/controllers/controller-types";

export const getOpenApiSpecificationController: Controller<[]> = async () => {
  const specification = await readFile(
    path.join(process.cwd(), "documents", "openapi.yaml"),
    "utf8",
  );

  return new Response(specification, {
    headers: {
      "Content-Type": "application/yaml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
