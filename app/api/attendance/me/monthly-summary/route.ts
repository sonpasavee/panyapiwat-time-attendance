import { requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/api";
import { idSchema, monthYear } from "@/validators/api";
import { getMyMonthlySummary } from "@/services/monthly-report.service";

export async function GET(request: Request) {
  try {
    const user = await requireUser("STUDENT");
    const query = new URL(request.url).searchParams;
    const { month, year } = monthYear(query);
    const academicTermId = query.has("academicTermId")
      ? idSchema.parse(query.get("academicTermId"))
      : undefined;
    return json(
      await getMyMonthlySummary(user.id, month, year, academicTermId),
    );
  } catch (error) {
    return handleError(error);
  }
}
