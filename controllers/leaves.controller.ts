import { handleError, json, requireSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import {
  buildAdminLeaveFilter,
  createLeave,
  deleteMyLeave,
  getMyLeave,
  listAdminLeaves,
  listMyLeaves,
  updateMyLeave,
} from "@/services/leave.service";
import {
  adminLeavesQuerySchema,
  idSchema,
  leaveSchema,
  monthYear,
  pagination,
} from "@/validators/api";
import type {
  RequestController,
  RequestWithParamsController,
} from "@/controllers/controller-types";

export const createMyLeaveController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    const user = await requireUser("STUDENT");
    const input = leaveSchema.parse(await request.json());
    return json({ leave: await createLeave(user.id, input) }, 201);
  } catch (error) {
    return handleError(error);
  }
};

export const listMyLeavesController: RequestController = async (request) => {
  try {
    const user = await requireUser("STUDENT");
    const query = new URL(request.url).searchParams;
    const { page, pageSize, skip } = pagination(query);
    const academicTermId = query.has("academicTermId")
      ? idSchema.parse(query.get("academicTermId"))
      : undefined;
    const { items, total } = await listMyLeaves(
      user.id,
      skip,
      pageSize,
      academicTermId,
    );
    return json({
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return handleError(error);
  }
};

export const getMyLeaveController: RequestWithParamsController<{
  id: string;
}> = async (_request, context) => {
  try {
    const user = await requireUser("STUDENT");
    const { id } = await context.params;
    return json({
      leave: await getMyLeave(user.id, idSchema.parse(id)),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const updateMyLeaveController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    const user = await requireUser("STUDENT");
    const { id } = await context.params;
    const input = leaveSchema.parse(await request.json());
    return json({
      leave: await updateMyLeave(user.id, idSchema.parse(id), input),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const deleteMyLeaveController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    const user = await requireUser("STUDENT");
    const { id } = await context.params;
    await deleteMyLeave(user.id, idSchema.parse(id));
    return json({ success: true });
  } catch (error) {
    return handleError(error);
  }
};

export const listAdminLeavesController: RequestController = async (request) => {
  try {
    await requireUser("ADMIN");
    const query = new URL(request.url).searchParams;
    const { page, pageSize, skip } = pagination(query);
    const filters = adminLeavesQuerySchema.parse(Object.fromEntries(query));
    const monthYearFilter =
      query.has("month") || query.has("year") ? monthYear(query) : undefined;
    const where = await buildAdminLeaveFilter({
      type: filters.type,
      month: monthYearFilter?.month,
      year: monthYearFilter?.year,
      userId: filters.userId,
      shopCode: filters.shopCode,
      gradeLevel: filters.gradeLevel,
      section: filters.section,
      academicTermId: filters.academicTermId,
      q: filters.q,
    });
    const { items, total } = await listAdminLeaves(
      where,
      skip,
      pageSize,
      filters.academicTermId,
    );
    return json({
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return handleError(error);
  }
};
