import { requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/api";
import { idSchema, pagination } from "@/validators/api";
import { listMyLeaves } from "@/services/leave.service";

export async function GET(request: Request) {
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
  }
  catch (error) { return handleError(error); }
}
