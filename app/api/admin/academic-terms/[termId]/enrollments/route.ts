import { requireUser } from "@/lib/auth";
import { handleError, json, requireSameOrigin } from "@/lib/api";
import { transferStudentsToAcademicTerm } from "@/services/user.service";
import {
  enrollmentTransferSchema,
  idSchema,
} from "@/validators/api";

type Context = {
  params: Promise<{ termId: string }>;
};

export async function POST(request: Request, context: Context) {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const { termId } = await context.params;
    const id = idSchema.parse(termId);
    const input = enrollmentTransferSchema.parse(await request.json());

    const result = await transferStudentsToAcademicTerm(id, input);
    return json(result);
  } catch (error) {
    return handleError(error);
  }
}