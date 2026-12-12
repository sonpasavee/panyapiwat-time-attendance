import { requireUser } from "@/lib/auth";
import { handleError, json, requireSameOrigin } from "@/lib/api";
import { activateAcademicTerm } from "@/services/user.service";
import { idSchema } from "@/validators/api";

type Context = {
  params: Promise<{ termId: string }>;
};

export async function POST(request: Request, context: Context) {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const { termId } = await context.params;
    const id = idSchema.parse(termId);
    return json(await activateAcademicTerm(id));
  } catch (error) {
    return handleError(error);
  }
}
