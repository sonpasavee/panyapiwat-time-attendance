import { ApiError, handleError, json, requireSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import {
  buildUserFilter,
  changeUserRole,
  createUserByAdmin,
  deleteUserByAdmin,
  getUserById,
  getUserProfile,
  listUsers,
  resetUserPassword,
  updateUserByAdmin,
  updateUserProfile,
} from "@/services/user.service";
import { importStudents } from "@/services/student-import.service";
import {
  adminUsersQuerySchema,
  idSchema,
  pagination,
  profileSchema,
  roleChangeSchema,
  studentImportSchema,
  userAdminSchema,
  userCreateSchema,
} from "@/validators/api";
import type {
  Controller,
  RequestController,
  RequestWithParamsController,
} from "@/controllers/controller-types";

const MAX_IMPORT_BODY_BYTES = 1024 * 1024;

async function readImportBodyWithinLimit(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_IMPORT_BODY_BYTES) {
      await reader.cancel();
      throw new ApiError(413, "Request body is too large", "PAYLOAD_TOO_LARGE");
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    throw new ApiError(
      400,
      "Request body must be valid UTF-8",
      "INVALID_ENCODING",
    );
  }
}

export const getCurrentUserController: Controller<[]> = async () => {
  try {
    const user = await requireUser();

    return json({
      user: await getUserProfile(user.id),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const updateCurrentUserController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);

    const user = await requireUser();
    const input = profileSchema.parse(await request.json());

    return json({
      user: await updateUserProfile(user.id, input),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const listAdminUsersController: RequestController = async (request) => {
  try {
    await requireUser("ADMIN");
    const query = new URL(request.url).searchParams;
    const filters = adminUsersQuerySchema.parse(Object.fromEntries(query));
    const { page, pageSize, skip } = pagination(query);
    const where = await buildUserFilter({
      role: filters.role,
      shopCode: filters.shopCode,
      gradeLevel: filters.gradeLevel,
      section: filters.section,
      academicTermId: filters.academicTermId,
      enrollmentView: filters.enrollmentView,
      query: filters.q,
    });
    const { items, total } = await listUsers(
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

export const createAdminUserController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");
    const input = userCreateSchema.parse(await request.json());
    return json({ user: await createUserByAdmin(input) }, 201);
  } catch (error) {
    return handleError(error);
  }
};

export const getAdminUserController: RequestWithParamsController<{
  id: string;
}> = async (_request, context) => {
  try {
    await requireUser("ADMIN");
    const { id } = await context.params;
    return json({
      user: await getUserById(idSchema.parse(id)),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const updateAdminUserController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    const requireAdmin = await requireUser("ADMIN");
    const { id } = await context.params;
    const input = userAdminSchema.parse(await request.json());
    return json({
      user: await updateUserByAdmin(
        idSchema.parse(id),
        input,
        requireAdmin.id,
      ),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const deleteAdminUserController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    const actor = await requireUser("ADMIN");
    const { id } = await context.params;
    return json(await deleteUserByAdmin(idSchema.parse(id), actor.id));
  } catch (error) {
    return handleError(error);
  }
};

export const changeAdminUserRoleController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    const actor = await requireUser("ADMIN");
    const { id } = await context.params;
    const userId = idSchema.parse(id);
    const { role } = roleChangeSchema.parse(await request.json());
    return json({
      user: await changeUserRole(userId, role, actor.id),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const resetAdminUserPasswordController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");
    const { id } = await context.params;
    return json(await resetUserPassword(idSchema.parse(id)));
  } catch (error) {
    return handleError(error);
  }
};

export const importAdminUsersController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    await requireUser("ADMIN");

    const contentLengthHeader = request.headers.get("content-length");
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_IMPORT_BODY_BYTES
    ) {
      throw new ApiError(413, "Request body is too large", "PAYLOAD_TOO_LARGE");
    }

    const body = await readImportBodyWithinLimit(request);
    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch {
      throw new ApiError(
        400,
        "Request body must be valid JSON",
        "INVALID_JSON",
      );
    }

    const { rows } = studentImportSchema.parse(payload);
    return json(await importStudents(rows), 201);
  } catch (error) {
    return handleError(error);
  }
};
