import { handleError, json, requireSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import {
  activateAcademicTerm,
  createAcademicTerm,
  deactivateAcademicTerm,
  transferStudentsToAcademicTerm,
  updateAcademicTermDateRange,
} from "@/services/user.service";
import {
  academicTermCreateSchema,
  academicTermUpdateSchema,
  enrollmentTransferSchema,
  idSchema,
} from "@/validators/api";
import type {
  RequestController,
  RequestWithParamsController,
} from "@/controllers/controller-types";

export const createAcademicTermController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const input = academicTermCreateSchema.parse(await request.json());
    const term = await createAcademicTerm(input);
    return json(term, 201);
  } catch (error) {
    return handleError(error);
  }
};

export const updateAcademicTermController: RequestWithParamsController<{
  termId: string;
}> = async (request, context) => {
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
};

export const activateAcademicTermController: RequestWithParamsController<{
  termId: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const { termId } = await context.params;
    const id = idSchema.parse(termId);
    return json(await activateAcademicTerm(id));
  } catch (error) {
    return handleError(error);
  }
};

export const transferAcademicTermEnrollmentsController: RequestWithParamsController<{
  termId: string;
}> = async (request, context) => {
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
};
