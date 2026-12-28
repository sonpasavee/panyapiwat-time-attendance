import { handleError, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getMyMoneyReport } from "@/services/money-tracker.service";
import { idSchema, monthYear } from "@/validators/api";
import type { RequestController } from "@/controllers/controller-types";

export const getMyMoneyReportController: RequestController = async (request) => {
  try {
    const user = await requireUser("STUDENT");

    const query = new URL(request.url).searchParams;
    const { month, year } = monthYear(query);
    const academicTermId = query.has("academicTermId")
      ? idSchema.parse(query.get("academicTermId"))
      : undefined;

    return json(
      await getMyMoneyReport(user.id, month, year, academicTermId),
    );
  } catch (error) {
    return handleError(error);
  }
};
