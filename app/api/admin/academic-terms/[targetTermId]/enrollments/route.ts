import { requireUser } from "@/lib/auth";
import { handleError, json, requireSameOrigin } from "@/lib/api";
import { transferStudentsToAcademicTerm } from "@/services/user.service";
import {
  enrollmentTransferSchema,
  idSchema,
} from "@/validators/api";

type Context = {
  params: Promise<{ targetTermId: string }>;
};

export async function POST(request: Request, context: Context) {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const { targetTermId } = await context.params;
    const targetId = idSchema.parse(targetTermId);
    const input = enrollmentTransferSchema.parse(await request.json());

    const result = await transferStudentsToAcademicTerm(targetId, input);
    return json(result);
  } catch (error) {
    return handleError(error);
  }
}