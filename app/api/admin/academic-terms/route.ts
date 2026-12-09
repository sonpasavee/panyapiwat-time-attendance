import { requireUser } from "@/lib/auth";
import { handleError, json, requireSameOrigin } from "@/lib/api";
import { createAcademicTerm } from "@/services/user.service";
import { academicTermCreateSchema } from "@/validators/api";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const input = academicTermCreateSchema.parse(await request.json());
    const term = await createAcademicTerm(input);

    return json(term, 201);
  } catch (error) {
    return handleError(error);
  }
}