import { requireUser } from "@/lib/auth";
import { handleError, json, requireSameOrigin } from "@/lib/api";
import {
  deactivateAcademicTerm,
  updateAcademicTermDateRange,
} from "@/services/user.service";
import {
  academicTermUpdateSchema,
  idSchema,
} from "@/validators/api";

type Context = {
  params: Promise<{ termId: string }>;
};

export async function PATCH(request: Request, context: Context) {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const { termId } = await context.params;
    const id = idSchema.parse(termId);
    const input = academicTermUpdateSchema.parse(await request.json());
    if ("isActive" in input) {
      return json(await deactivateAcademicTerm(id));
    }
    return json(await updateAcademicTermDateRange(id, input));
  } catch (error) {
    return handleError(error);
  }
}
