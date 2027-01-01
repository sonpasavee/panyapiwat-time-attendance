import { ApiError } from "@/lib/api";
import type { Prisma } from "@/app/generated/prisma/client";
import { findAcademicTermDateRange, findUserIdsByLatestEnrollment } from "@/repositories/user.repository";
import {
  checkoutAttendance,
  countAttendance,
  countCheckOutMoods,
  getStudentMoodStats as getStudentMoodStatsRecord,
  countMonthlyAttendanceDays as countMonthlyAttendanceDaysRecord,
  createAttendance,
  findActiveAcademicTerm,
  findAdminAttendanceById,
  findAttendanceByIdAndUser,
  findAttendanceByUserAndDate,
  findAttendanceByUserAndDateWithMoney,
  findLatestOpenAttendance,
  findLatestOpenAttendanceWithMoney,
  hasEnrollmentInAcademicTerm,
  listAdminAttendance as listAdminAttendanceRecords,
  listAdminAttendanceStatusRows,
  listMyAttendance as listMyAttendanceRecords,
  listUserAttendance as listUserAttendanceRecords,
} from "@/repositories/attendance.repository";

import { bangkokWorkDate } from "@/lib/time";
import { hideExpiredAttendancePhotos } from "@/lib/attendance-image-retention";
import { deleteAttendanceImage, uploadAttendanceImage } from "@/lib/cloudinary";
import { findLeaveCoveringDate } from "@/repositories/leave.repository";

import {
  associateMoneyRowsWithAttendance,
  buildMoneyRows,
  checkInTermDateError,
  checkOutRuleError,
  resolveCheckInTerm,
} from "@/services/attendance.logic";
import { intersectDateRangeWithTerm } from "@/services/academic-term.logic";

const DAY_MS = 24 * 60 * 60 * 1000;

function emptyDateRange() {
  const empty = new Date(0);
  return { gte: empty, lt: empty };
}

type MoneyInput = {
  cashAmount?: string;
  truemoneyAmount?: string;
};

// อนุญาตให้กะที่เริ่มก่อนเที่ยงคืนเช็กเอาท์ต่อได้ไม่เกิน 24 ชั่วโมง
const MAX_OPEN_SHIFT_MS = 24 * 60 * 60 * 1000;

function moneyRows(direction: "IN" | "OUT", input: MoneyInput) {
  const rows = buildMoneyRows(direction, input);

  if (rows.length === 0) {
    throw new ApiError(
      400,
      "กรุณากรอกเงินสดหรือ TrueMoney อย่างน้อยหนึ่งช่อง",
      "VALIDATION_ERROR",
    );
  }

  return rows;
}

// ========================================
// Check In
// ========================================

export async function checkIn(
  userId: string,
  input: {
    image: File;
    note?: string;
    cashAmount?: string;
    truemoneyAmount?: string;
  },
) {
  const now = new Date();
  const workDate = bangkokWorkDate(now);

  const [leave, openShift, activeTerm] = await Promise.all([
    findLeaveCoveringDate(userId, workDate),
    findLatestOpenAttendance(
      userId,
      new Date(now.getTime() - MAX_OPEN_SHIFT_MS),
    ),
    findActiveAcademicTerm(),
  ]);

  if (leave) {
    throw new ApiError(
      409,
      "วันนี้มีวันหยุดหรือการลา ไม่สามารถเช็กอินได้",
      "ON_LEAVE",
    );
  }

  if (openShift) {
    throw new ApiError(
      409,
      "กรุณาเช็กเอาท์กะที่ยังค้างอยู่ก่อนเช็กอินใหม่",
      "OPEN_ATTENDANCE_EXISTS",
    );
  }

  const termDateError = activeTerm
    ? checkInTermDateError(workDate, activeTerm)
    : null;

  if (termDateError === "TERM_DATE_RANGE_NOT_SET") {
    throw new ApiError(
      409,
      "เทอมที่เปิดใช้งานยังไม่ได้กำหนดวันเริ่มและวันสิ้นสุด กรุณาติดต่อผู้ดูแลระบบ",
      termDateError,
    );
  }
  if (termDateError === "TERM_NOT_STARTED") {
    throw new ApiError(
      409,
      "เทอมที่เปิดใช้งานยังไม่เริ่ม ไม่สามารถเช็กอินได้",
      termDateError,
    );
  }
  if (termDateError === "TERM_ENDED") {
    throw new ApiError(
      409,
      "เทอมที่เปิดใช้งานสิ้นสุดแล้ว ไม่สามารถเช็กอินได้",
      termDateError,
    );
  }

  const hasEnrollment = activeTerm
    ? await hasEnrollmentInAcademicTerm(userId, activeTerm.id)
    : false;
  const termDecision = resolveCheckInTerm(
    activeTerm?.id ?? null,
    hasEnrollment,
  );

  if ("error" in termDecision) {
    if (termDecision.error === "NO_ACTIVE_TERM") {
      throw new ApiError(
        409,
        "ขณะนี้ยังไม่มีเทอมที่เปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
        termDecision.error,
      );
    }

    throw new ApiError(
      403,
      "คุณไม่มีรายชื่อในเทอมที่กำลังเปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
      termDecision.error,
    );
  }

  let image:
    | {
        url: string;
        publicId: string;
      }
    | undefined;

  try {
    image = await uploadAttendanceImage(
      input.image,
      `attendance/${userId}/check-in`,
    );

    return await createAttendance({
      userId,
      academicTermId: termDecision.academicTermId,
      workDate,
      checkInAt: now,
      checkInPhotoUrl: image.url,
      checkInImagePublicId: image.publicId,
      checkInNote: input.note,
      money: {
        create: moneyRows("IN", input),
      },
    });
  } catch (error) {
    if (image) {
      await deleteAttendanceImage(image.publicId).catch(() => undefined);
    }

    throw error;
  }
}

// ========================================
// Check Out
// ========================================

export async function checkOut(
  userId: string,
  input: {
    image: File;
    mood: "GOOD" | "NEUTRAL" | "NOT_GOOD";
    note?: string;
    cashAmount?: string;
    truemoneyAmount?: string;
  },
) {
  let image:
    | {
        url: string;
        publicId: string;
      }
    | undefined;

  try {
    const now = new Date();
    const openShift = await findLatestOpenAttendance(
      userId,
      new Date(now.getTime() - MAX_OPEN_SHIFT_MS),
    );

    if (!openShift) {
      const today = await findAttendanceByUserAndDate(
        userId,
        bangkokWorkDate(now),
      );

      if (today?.checkOutAt) {
        throw new ApiError(
          409,
          "Already checked out today",
          "ALREADY_CHECKED_OUT",
        );
      }

      throw new ApiError(
        409,
        "Check in before checking out",
        "CHECK_IN_REQUIRED",
      );
    }

    const leave = await findLeaveCoveringDate(userId, openShift.workDate);
    if (leave) {
      throw new ApiError(
        409,
        "วันที่ของกะนี้มีวันหยุดหรือการลา ไม่สามารถเช็กเอาท์ได้",
        "ON_LEAVE",
      );
    }

    const checkoutError = checkOutRuleError(openShift, now);

    if (checkoutError === "CHECK_IN_REQUIRED") {
      throw new ApiError(409, "Check in before checking out", checkoutError);
    }

    if (checkoutError === "ALREADY_CHECKED_OUT") {
      throw new ApiError(409, "Already checked out today", checkoutError);
    }

    if (checkoutError === "INVALID_TIME_ORDER") {
      throw new ApiError(
        409,
        "Check-out cannot be before check-in",
        checkoutError,
      );
    }

    image = await uploadAttendanceImage(
      input.image,
      `attendance/${userId}/check-out`,
    );

    const attendance = await checkoutAttendance(
      openShift.id,
      {
        checkOutAt: now,
        checkOutPhotoUrl: image.url,
        checkOutImagePublicId: image.publicId,
        checkOutNote: input.note,
        checkOutMood: input.mood,
        workMinutes: Math.floor(
          (now.getTime() - openShift.checkInAt.getTime()) / 60000,
        ),
      },
      (attendanceId) =>
        associateMoneyRowsWithAttendance(
          attendanceId,
          moneyRows("OUT", input),
        ),
    );
    if (!attendance) {
      throw new ApiError(
        409,
        "Already checked out today",
        "ALREADY_CHECKED_OUT",
      );
    }
    return attendance;
  } catch (error) {
    if (image) {
      await deleteAttendanceImage(image.publicId).catch(() => undefined);
    }

    throw error;
  }
}

// ========================================
// List My Attendance
// ========================================

export async function listMyAttendance(
  userId: string,
  where: {
    userId: string;
    academicTermId?: string;
    workDate?: {
      gte: Date;
      lt: Date;
    };
  },
  skip: number,
  take: number,
) {
  let boundedWorkDate = where.workDate;
  if (where.academicTermId) {
    const term = await findAcademicTermDateRange(where.academicTermId);
    if (!term?.startDate || !term.endDate) {
      boundedWorkDate = emptyDateRange();
    } else {
      const range = boundedWorkDate ?? {
        gte: term.startDate,
        lt: new Date(term.endDate.getTime() + DAY_MS),
      };
      boundedWorkDate = intersectDateRangeWithTerm(range, term) ?? emptyDateRange();
    }
  }
  const { items, total } = await listMyAttendanceRecords(
    { ...where, ...(boundedWorkDate ? { workDate: boundedWorkDate } : {}) },
    {
      userId,
      ...(where.academicTermId
        ? { academicTermId: where.academicTermId }
        : {}),
      ...(boundedWorkDate ? { workDate: boundedWorkDate } : {}),
    },
    skip,
    take,
  );

  return {
    items: items.map((item) => hideExpiredAttendancePhotos(item)),
    total,
  };
}

// ========================================
// Get Today's Attendance
// ========================================

export async function getTodayAttendance(userId: string) {
  const now = new Date();
  const attendance = await findAttendanceByUserAndDateWithMoney(
    userId,
    bangkokWorkDate(now),
  );

  if (attendance) return hideExpiredAttendancePhotos(attendance);

  // หลังเที่ยงคืน กะของเมื่อวานอาจยังเปิดอยู่ ต้องแสดงเพื่อให้เช็กเอาท์ต่อได้
  const openShift = await findLatestOpenAttendanceWithMoney(
    userId,
    new Date(now.getTime() - MAX_OPEN_SHIFT_MS),
  );
  return openShift ? hideExpiredAttendancePhotos(openShift) : null;
}

// ========================================
// Get My Attendance By ID
// ========================================

export async function getMyAttendanceById(userId: string, id: string) {
  const attendance = await findAttendanceByIdAndUser(id, userId);
  return attendance ? hideExpiredAttendancePhotos(attendance) : null;
}

// ========================================
// List Admin Attendance
// ========================================

export async function listAdminAttendance(
  where: Prisma.AttendanceWhereInput,
  skip: number,
  take: number,
  sort: "asc" | "desc" = "desc",
  academicTermId?: string,
) {
  const { items, total } = await listAdminAttendanceRecords(
    where,
    skip,
    take,
    sort,
    academicTermId,
  );

  return {
    items: items.map((item) => hideExpiredAttendancePhotos(item)),
    total,
  };
}

export async function getAdminAttendanceStats(
  where: Prisma.AttendanceWhereInput,
  today: Date,
) {
  const [total, complete, working, missed] = await Promise.all([
    countAttendance(where),
    countAttendance({ AND: [where, { checkOutAt: { not: null } }] }),
    countAttendance({
      AND: [where, { checkOutAt: null }, { workDate: { gte: today } }],
    }),
    countAttendance({
      AND: [where, { checkOutAt: null }, { workDate: { lt: today } }],
    }),
  ]);

  return { total, complete, working, missed };
}

export function getAdminCheckOutMoodStats(where: Prisma.AttendanceWhereInput) {
  return countCheckOutMoods(where);
}

export function getAdminStudentMoodStats(userId: string, academicTermId: string) {
  return getStudentMoodStatsRecord(userId, academicTermId);
}

export async function getAdminAttendanceDailyStatuses(
  where: Prisma.AttendanceWhereInput,
  todayISO: string,
) {
  const records = await listAdminAttendanceStatusRows(where);
  const byDate = new Map<string, { hasComplete: boolean; hasOpen: boolean }>();
  for (const record of records) {
    const date = record.workDate.toISOString().slice(0, 10);
    const day = byDate.get(date) ?? { hasComplete: false, hasOpen: false };
    if (record.checkOutAt) day.hasComplete = true;
    else day.hasOpen = true;
    byDate.set(date, day);
  }
  return [...byDate.entries()].map(([date, day]) => ({
    date,
    status: day.hasOpen
      ? "missed" as const
      : day.hasComplete
        ? "complete" as const
        : date >= todayISO
          ? "working" as const
          : "missed" as const,
  }));
}

export function countMonthlyAttendanceDays(
  range: { gte: Date; lt: Date },
  academicTermId?: string,
) {
  return countMonthlyAttendanceDaysRecord(range, academicTermId);
}

// ========================================
// Get Admin Attendance By ID
// ========================================

export async function getAdminAttendanceById(id: string, academicTermId?: string) {
  const attendance = await findAdminAttendanceById(id, academicTermId);
  return attendance ? hideExpiredAttendancePhotos(attendance) : null;
}

// ========================================
// List User Attendance
// ========================================

export async function listUserAttendance(
  userId: string,
  skip: number,
  take: number,
) {
  const { items, total } = await listUserAttendanceRecords(
    userId,
    skip,
    take,
  );

  return {
    items: items.map((item) => hideExpiredAttendancePhotos(item)),
    total,
  };
}

// ========================================
// Build Admin Attendance Filter
// ========================================

export async function buildAdminAttendanceFilter(input: {
  date?: string;
  dateRange?: { gte: Date; lt: Date };
  monthRange?: {
    gte: Date;
    lt: Date;
  };
  shopCode?: string;
  academicTermId?: string;
  gradeLevel?: number;
  section?: string;
  status?: "checked-in" | "checked-out" | "complete" | "working" | "missed";
  today?: Date;
  query?: string;
}): Promise<Prisma.AttendanceWhereInput> {
  const conditions: Prisma.AttendanceWhereInput[] = [];
  let dateRange: { gte: Date; lt: Date } | null | undefined = input.dateRange ?? input.monthRange;

  if (input.date) {
    const dayStart = new Date(`${input.date}T00:00:00.000Z`);
    dateRange = { gte: dayStart, lt: new Date(dayStart.getTime() + DAY_MS) };
  }

  if (input.academicTermId) {
    conditions.push({ academicTermId: input.academicTermId });
    const term = await findAcademicTermDateRange(input.academicTermId);
    if (term?.startDate && term.endDate) {
      const termRange = {
        gte: term.startDate,
        lt: new Date(term.endDate.getTime() + DAY_MS),
      };
      dateRange = dateRange
        ? intersectDateRangeWithTerm(dateRange, term) ?? emptyDateRange()
        : termRange;
    } else {
      dateRange = emptyDateRange();
    }
  }

  if (dateRange) {
    conditions.push({ workDate: dateRange });
  }

  if (input.status === "checked-in") {
    conditions.push({ checkOutAt: null });
  } else if (input.status === "checked-out" || input.status === "complete") {
    conditions.push({ checkOutAt: { not: null } });
  } else if (input.status === "working") {
    conditions.push({ checkOutAt: null });
    if (input.today) conditions.push({ workDate: { gte: input.today } });
  } else if (input.status === "missed") {
    conditions.push({ checkOutAt: null });
    if (input.today) conditions.push({ workDate: { lt: input.today } });
  }

  const hasEnrollmentFilter = Boolean(
    input.shopCode || input.gradeLevel || input.section,
  );
  const latestIds = !input.academicTermId && hasEnrollmentFilter
    ? await findUserIdsByLatestEnrollment({ branchName: input.shopCode, yearLevel: input.gradeLevel, section: input.section })
    : undefined;
  const userFilter: Prisma.UserScalarRelationFilter = {
    is: {
      ...(input.academicTermId
        && hasEnrollmentFilter
        ? { enrollments: { some: {
            academicTermId: input.academicTermId,
            ...(input.shopCode ? { branch: { name: input.shopCode } } : {}),
            ...(input.gradeLevel || input.section ? { classGroup: {
              ...(input.gradeLevel ? { yearLevel: input.gradeLevel } : {}),
              ...(input.section ? { section: input.section } : {}),
            } } : {}),
          } } }
        : !input.academicTermId && latestIds
          ? { id: { in: latestIds } }
          : {}),
      ...(input.query
        ? {
            OR: [
              { studentId: { contains: input.query } },
              { employeeCode: { contains: input.query } },
              { firstName: { contains: input.query, mode: "insensitive" } },
              { lastName: { contains: input.query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
  };

  conditions.push({ user: userFilter });

  return {
    AND: conditions,
  };
}
