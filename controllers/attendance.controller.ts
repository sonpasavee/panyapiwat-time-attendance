import { ApiError, handleError, json, requireSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { bangkokDateKey } from "@/lib/format";
import { monthRange } from "@/lib/time";
import {
  buildAdminAttendanceFilter,
  checkIn,
  checkOut,
  getAdminAttendanceById,
  getAdminAttendanceDailyStatuses,
  getAdminStudentMoodStats,
  getMyAttendanceById,
  getTodayAttendance,
  listAdminAttendance,
  listMyAttendance,
  listUserAttendance,
} from "@/services/attendance.service";
import { getMyMonthlySummary } from "@/services/monthly-report.service";
import { summarizeDailyMoney } from "@/services/money-tracker.logic";
import {
  adminAttendanceQuerySchema,
  attendanceFieldsSchema,
  checkOutMoodSchema,
  idSchema,
  monthYear,
  pagination,
} from "@/validators/api";
import type {
  Controller,
  RequestController,
  RequestWithParamsController,
} from "@/controllers/controller-types";

export const getTodayAttendanceController: Controller<[]> = async () => {
  try {
    const user = await requireUser("STUDENT");
    const attendance = await getTodayAttendance(user.id);
    return json({
      checkedIn: !!attendance,
      checkedOut: !!attendance?.checkOutAt,
      attendance,
      moneySummary: attendance ? summarizeDailyMoney(attendance.money) : null,
    });
  } catch (error) {
    return handleError(error);
  }
};

export const getMyMonthlySummaryController: RequestController = async (request) => {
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
};

export const checkInController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    const user = await requireUser("STUDENT");
    const form = await request.formData();
    const image = form.get("image");
    if (!(image instanceof File)) {
      throw new ApiError(400, "image is required", "INVALID_IMAGE");
    }
    const input = attendanceFieldsSchema.parse({
      cashAmount: form.get("cashAmount") || undefined,
      truemoneyAmount: form.get("truemoneyAmount") || undefined,
      note: form.get("note") || undefined,
    });
    const attendance = await checkIn(user.id, {
      image,
      ...input,
    });
    return json(
      { attendance, moneySummary: summarizeDailyMoney(attendance.money) },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
};

export const checkOutController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    const user = await requireUser("STUDENT");
    const form = await request.formData();
    const image = form.get("image");
    if (!(image instanceof File)) {
      throw new ApiError(400, "image is required", "INVALID_IMAGE");
    }
    const input = attendanceFieldsSchema.parse({
      cashAmount: form.get("cashAmount") || undefined,
      truemoneyAmount: form.get("truemoneyAmount") || undefined,
      note: form.get("note") || undefined,
    });
    const mood = checkOutMoodSchema.safeParse(form.get("mood"));
    if (!mood.success) {
      throw new ApiError(400, "กรุณาเลือกอารมณ์ก่อนเช็กเอาท์", "VALIDATION_ERROR");
    }
    const attendance = await checkOut(user.id, {
      image,
      mood: mood.data,
      ...input,
    });
    return json({
      attendance,
      moneySummary: summarizeDailyMoney(attendance.money),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const listMyAttendanceController: RequestController = async (request) => {
  try {
    const user = await requireUser("STUDENT");
    const url = new URL(request.url);
    const { page, pageSize, skip } = pagination(url.searchParams);
    const where: {
      userId: string;
      academicTermId?: string;
      workDate?: ReturnType<typeof monthRange>;
    } = { userId: user.id };
    if (url.searchParams.has("academicTermId")) {
      where.academicTermId = idSchema.parse(
        url.searchParams.get("academicTermId"),
      );
    }
    if (url.searchParams.has("month") || url.searchParams.has("year")) {
      const { month, year } = monthYear(url.searchParams);
      where.workDate = monthRange(year, month);
    }
    const { items, total } = await listMyAttendance(
      user.id,
      where,
      skip,
      pageSize,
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

export const getMyAttendanceByIdController: RequestWithParamsController<{
  id: string;
}> = async (_request, context) => {
  try {
    const user = await requireUser("STUDENT");
    const { id } = await context.params;
    const attendance = await getMyAttendanceById(user.id, idSchema.parse(id));
    if (!attendance) {
      throw new ApiError(404, "Attendance not found", "NOT_FOUND");
    }
    return json({
      attendance,
      moneySummary: summarizeDailyMoney(attendance.money),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const listAdminAttendanceController: RequestController = async (request) => {
  try {
    await requireUser("ADMIN");
    const query = new URL(request.url).searchParams;
    const { page, pageSize, skip } = pagination(query);
    const filters = adminAttendanceQuerySchema.parse(Object.fromEntries(query));
    const month =
      query.has("month") || query.has("year") ? monthYear(query) : undefined;
    const requestedRange = filters.startDate && filters.endDate
      ? {
          gte: new Date(`${filters.startDate}T00:00:00.000Z`),
          lt: new Date(new Date(`${filters.endDate}T00:00:00.000Z`).getTime() + 86_400_000),
        }
      : undefined;
    const baseWhere = await buildAdminAttendanceFilter({
      date: filters.date,
      dateRange: requestedRange,
      monthRange: month ? monthRange(month.year, month.month) : undefined,
      shopCode: filters.shopCode,
      gradeLevel: filters.gradeLevel,
      section: filters.section,
      academicTermId: filters.academicTermId,
      query: filters.q,
    });
    const where = filters.status
      ? await buildAdminAttendanceFilter({
          date: filters.date,
          dateRange: requestedRange,
          monthRange: month ? monthRange(month.year, month.month) : undefined,
          shopCode: filters.shopCode,
          gradeLevel: filters.gradeLevel,
          section: filters.section,
          academicTermId: filters.academicTermId,
          status: filters.status,
          today: new Date(`${bangkokDateKey()}T00:00:00.000Z`),
          query: filters.q,
        })
      : baseWhere;
    const sort = filters.sort ?? "desc";
    const { items, total } = await listAdminAttendance(
      where,
      skip,
      pageSize,
      sort,
    );
    const dailyStatuses = requestedRange || month || filters.date
      ? await getAdminAttendanceDailyStatuses(baseWhere, bangkokDateKey())
      : [];
    return json({
      items,
      dailyStatuses,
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

export const getAdminAttendanceByIdController: RequestWithParamsController<{
  id: string;
}> = async (request, context) => {
  try {
    await requireUser("ADMIN");
    const { id } = await context.params;
    const academicTermId =
      new URL(request.url).searchParams.get("academicTermId") ?? undefined;
    const attendance = await getAdminAttendanceById(
      idSchema.parse(id),
      academicTermId,
    );
    if (!attendance) {
      throw new ApiError(404, "Attendance not found", "NOT_FOUND");
    }
    return json({ attendance });
  } catch (error) {
    return handleError(error);
  }
};

export const listUserAttendanceController: RequestWithParamsController<{
  userId: string;
}> = async (request, context) => {
  try {
    await requireUser("ADMIN");
    const { userId } = await context.params;
    const id = idSchema.parse(userId);
    const { page, pageSize, skip } = pagination(
      new URL(request.url).searchParams,
    );
    const { items, total } = await listUserAttendance(id, skip, pageSize);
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

export const getAdminStudentMoodStatsController: RequestWithParamsController<{
  userId: string;
}> = async (request, context) => {
  try {
    await requireUser("ADMIN");
    const { userId } = await context.params;
    const academicTermId = idSchema.parse(new URL(request.url).searchParams.get("academicTermId"));
    return json(await getAdminStudentMoodStats(idSchema.parse(userId), academicTermId));
  } catch (error) {
    return handleError(error);
  }
};
