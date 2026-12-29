import { bangkokWorkDate, monthRange } from "@/lib/time";
import {
  findReportStudent,
  findReportAcademicTerm,
  listReportAcademicTerms,
  listReportShopCodesForTerm,
  listDailyReportAttendance,
  listDailyReportLeaves,
  listMonthlyReportAttendanceSummary,
  listTermDashboardAttendanceSummary,
  listMonthlyReportLeaves,
  listReportRoster,
  listUserMonthlyDetailAttendance,
  listUserMonthlyDetailLeaves,
} from "@/repositories/admin-report.repository";
import { intersectDateRangeWithTerm } from "@/services/academic-term.logic";
import {
  amountToCents,
  centsToAmount,
  summarizeDailyMoney,
  type DailyMoneySummary,
} from "@/services/money-tracker.logic";

export type ReportUserFilter = {
  academicTermId: string;
  includeInactive?: boolean;
  shopCode?: string;
  gradeLevel?: number;
  section?: string;
  q?: string;
};

export type DailyRowStatus =
  | "COMPLETE"
  | "WORKING"
  | "MISSED_CHECKOUT"
  | "NO_CHECKIN"
  | "SICK"
  | "PERSONAL"
  | "HOLIDAY";

export type DailyRow = {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    studentId: string | null;
    employeeCode: string | null;
    shopCode: string | null;
    yearLevel: number | null;
    section: string | null;
  };
  checkInAt: Date | null;
  checkOutAt: Date | null;
  workMinutes: number | null;
  checkInPhotoUrl: string | null;
  checkOutPhotoUrl: string | null;
  leaveType: "SICK" | "PERSONAL" | "HOLIDAY" | null;
  status: DailyRowStatus;
  moneySummary: DailyMoneySummary | null;
};

export type MonthlyRow = {
  user: DailyRow["user"];
  attendanceDays: number;
  completeDays: number;
  leaveDays: number;
  totalMinutes: number;
};

const IMAGE_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function availablePhotoUrl(url: string | null, uploadedAt: Date | null) {
  return url && uploadedAt && Date.now() - uploadedAt.getTime() < IMAGE_RETENTION_MS
    ? url
    : null;
}

// รายชื่อนักศึกษาที่ใช้งานอยู่ (roster ตั้งต้นของหน้ารายงาน)
async function userWhere(filter: ReportUserFilter) {
  return {
    role: "STUDENT" as const,
    ...(!filter.includeInactive ? { isActive: true } : {}),
    enrollments: { some: {
      academicTermId: filter.academicTermId,
      ...(filter.shopCode ? { branch: { name: filter.shopCode } } : {}),
      ...(filter.gradeLevel || filter.section ? { classGroup: {
        ...(filter.gradeLevel ? { yearLevel: filter.gradeLevel } : {}),
        ...(filter.section ? { section: filter.section } : {}),
      } } : {}),
    } },
    ...(filter.q
      ? {
          OR: [
            { studentId: { contains: filter.q } },
            { employeeCode: { contains: filter.q } },
            {
              firstName: { contains: filter.q, mode: "insensitive" as const },
            },
            { lastName: { contains: filter.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
}

async function getRoster(filter: ReportUserFilter) {
  return listReportRoster(await userWhere(filter), filter.academicTermId);
}

// รหัสร้านทั้งหมดของนักศึกษา active (ไว้ทำ dropdown ตัวกรอง)
export function listReportTerms() {
  return listReportAcademicTerms();
}

export function listActiveShopCodes(academicTermId: string) {
  return listReportShopCodesForTerm(academicTermId);
}

function minutesBetween(checkInAt: Date, checkOutAt: Date) {
  return Math.max(
    0,
    Math.floor((checkOutAt.getTime() - checkInAt.getTime()) / 60000),
  );
}

// รายวัน: roster ทุกคน + attendance ของวันนั้น + ใบลาที่คลุมวันนั้น
export async function getDailyReport(
  dateISO: string,
  filter: ReportUserFilter,
) {
  const workDate = new Date(`${dateISO}T00:00:00.000Z`);
  const [roster, term] = await Promise.all([
    getRoster(filter),
    findReportAcademicTerm(filter.academicTermId),
  ]);
  const ids = roster.map((u) => u.id);
  const dayRange = {
    gte: workDate,
    lt: new Date(workDate.getTime() + 24 * 60 * 60 * 1000),
  };
  const leaveRange = term
    ? intersectDateRangeWithTerm(dayRange, term)
    : null;
  const attendanceRange = filter.academicTermId
    ? term
      ? intersectDateRangeWithTerm(dayRange, term)
      : null
    : dayRange;

  const [attendances, leaves] = await Promise.all([
    ids.length === 0 || !attendanceRange
      ? []
      : listDailyReportAttendance(ids, workDate, filter.academicTermId),
    ids.length === 0 || !leaveRange
      ? []
      : listDailyReportLeaves(ids, workDate),
  ]);

  const attendanceByUser = new Map(attendances.map((a) => [a.userId, a]));
  const leaveByUser = new Map(leaves.map((l) => [l.userId, l.type]));
  const todayISO = bangkokWorkDate().toISOString().slice(0, 10);
  const isPastDate = dateISO < todayISO;

  const rows: DailyRow[] = roster.map((user) => {
    const att = attendanceByUser.get(user.id) ?? null;
    const leaveType = leaveByUser.get(user.id) ?? null;
    const status: DailyRowStatus = att
      ? att.checkOutAt
        ? "COMPLETE"
        : isPastDate
          ? "MISSED_CHECKOUT"
          : "WORKING"
      : (leaveType ?? "NO_CHECKIN");
    return {
      user,
      checkInAt: att?.checkInAt ?? null,
      checkOutAt: att?.checkOutAt ?? null,
      workMinutes: att
        ? (att.workMinutes ??
          (att.checkOutAt
            ? minutesBetween(att.checkInAt, att.checkOutAt)
            : null))
        : null,
      checkInPhotoUrl: availablePhotoUrl(att?.checkInPhotoUrl ?? null, att?.checkInAt ?? null),
      checkOutPhotoUrl: availablePhotoUrl(att?.checkOutPhotoUrl ?? null, att?.checkOutAt ?? null),
      leaveType,
      status,
      moneySummary: att ? summarizeDailyMoney(att.money) : null,
    };
  });

  const checkedIn = rows.filter((r) => r.checkInAt).length;
  const complete = rows.filter((r) => r.status === "COMPLETE").length;
  const totalMinutes = rows.reduce((sum, r) => sum + (r.workMinutes ?? 0), 0);

  return {
    date: dateISO,
    rows,
    totals: {
      total: rows.length,
      checkedIn,
      complete,
      notCheckedOut: checkedIn - complete,
      totalMinutes,
      averageMinutes: complete > 0 ? Math.round(totalMinutes / complete) : 0,
    },
  };
}

// รายเดือน: roster ทุกคน + สรุป attendance + นับวันลาที่คาบเกี่ยวเดือน
export async function getMonthlyReportOverview(
  month: number,
  year: number,
  filter: ReportUserFilter,
) {
  const range = monthRange(year, month);
  const [roster, term] = await Promise.all([
    getRoster(filter),
    findReportAcademicTerm(filter.academicTermId),
  ]);
  const ids = roster.map((u) => u.id);
  const leaveRange = term
    ? intersectDateRangeWithTerm(range, term)
    : null;
  const attendanceRange = filter.academicTermId
    ? term
      ? intersectDateRangeWithTerm(range, term)
      : null
    : range;

  const [attendanceSummaries, leaves] = await Promise.all([
    ids.length === 0 || !attendanceRange
      ? []
      : listMonthlyReportAttendanceSummary(ids, attendanceRange, filter.academicTermId),
    ids.length === 0 || !leaveRange
      ? []
      : listMonthlyReportLeaves(ids, leaveRange),
  ]);

  const stats = new Map(
    attendanceSummaries.map((summary) => [summary.userId, summary]),
  );

  // นับวันลาที่คาบเกี่ยวเดือนนี้แบบไม่ซ้ำวัน แม้มีใบลาซ้อนกัน
  const leaveDates = new Map<string, Set<string>>();
  for (const l of leaves) {
    const leaveStart = leaveRange?.gte ?? range.gte;
    const leaveEnd = leaveRange?.lt ?? range.lt;
    const start = l.startDate < leaveStart ? leaveStart : l.startDate;
    const end =
      l.endDate >= leaveEnd ? new Date(leaveEnd.getTime() - 1) : l.endDate;
    for (let time = start.getTime(); time <= end.getTime(); time += 86400000) {
      const day = new Date(time).toISOString().slice(0, 10);
      const dates = leaveDates.get(l.userId) ?? new Set<string>();
      dates.add(day);
      leaveDates.set(l.userId, dates);
    }
  }

  const rows: MonthlyRow[] = roster.map((user) => {
    const s = stats.get(user.id) ?? {
      attendanceDays: 0,
      completeDays: 0,
      totalMinutes: 0,
    };
    return { user, ...s, leaveDays: leaveDates.get(user.id)?.size ?? 0 };
  });

  const totalMinutes = rows.reduce((sum, r) => sum + r.totalMinutes, 0);
  const completeDays = rows.reduce((sum, r) => sum + r.completeDays, 0);

  return {
    month,
    year,
    rows,
    totals: {
      total: rows.length,
      totalMinutes,
      completeDays,
      averageMinutes:
        rows.length > 0 ? Math.round(totalMinutes / rows.length) : 0,
    },
  };
}

export async function getTermDashboardOverview(
  filter: ReportUserFilter,
  range: { gte: Date; lt: Date },
  options: { noAttendanceOffset?: number; noAttendanceLimit?: number } = {},
) {
  const roster = await getRoster(filter);
  const ids = roster.map((user) => user.id);

  const [attendanceSummaries, leaves] = await Promise.all([
    ids.length === 0
      ? []
      : listTermDashboardAttendanceSummary(ids, range, filter.academicTermId),
    ids.length === 0
      ? []
      : listMonthlyReportLeaves(ids, range),
  ]);

  const stats = new Map<string, {
    attendanceDays: number;
    completeDays: number;
    totalMinutes: number;
  }>();
  const monthlyAttendanceCounts = new Map<string, number>();
  for (const summary of attendanceSummaries) {
    const current = stats.get(summary.userId);
    if (current) {
      current.attendanceDays += summary.attendanceDays;
      current.completeDays += summary.completeDays;
      current.totalMinutes += summary.totalMinutes;
    } else {
      stats.set(summary.userId, {
        attendanceDays: summary.attendanceDays,
        completeDays: summary.completeDays,
        totalMinutes: summary.totalMinutes,
      });
    }
    monthlyAttendanceCounts.set(
      summary.monthKey,
      (monthlyAttendanceCounts.get(summary.monthKey) ?? 0) + summary.attendanceDays,
    );
  }

  const leaveDates = new Map<string, Set<string>>();
  for (const leave of leaves) {
    const start = leave.startDate < range.gte ? range.gte : leave.startDate;
    const end = leave.endDate >= range.lt ? new Date(range.lt.getTime() - 1) : leave.endDate;
    for (let time = start.getTime(); time <= end.getTime(); time += 86400000) {
      const dates = leaveDates.get(leave.userId) ?? new Set<string>();
      dates.add(new Date(time).toISOString().slice(0, 10));
      leaveDates.set(leave.userId, dates);
    }
  }

  let studentsWithAttendanceCount = 0;
  let totalAttendanceDays = 0;
  let totalCompleteDays = 0;
  let totalLeaveDays = 0;
  let totalMinutes = 0;
  let noAttendanceCount = 0;
  const noAttendanceStudents: MonthlyRow[] = [];
  const noAttendanceOffset = options.noAttendanceOffset ?? 0;
  const noAttendanceLimit = options.noAttendanceLimit ?? 6;

  for (const user of roster) {
    const summary = stats.get(user.id);
    const attendanceDays = summary?.attendanceDays ?? 0;
    const completeDays = summary?.completeDays ?? 0;
    const leaveDays = leaveDates.get(user.id)?.size ?? 0;
    const minutes = summary?.totalMinutes ?? 0;
    totalAttendanceDays += attendanceDays;
    totalCompleteDays += completeDays;
    totalLeaveDays += leaveDays;
    totalMinutes += minutes;
    if (attendanceDays > 0) {
      studentsWithAttendanceCount += 1;
    } else {
      if (noAttendanceCount >= noAttendanceOffset && noAttendanceStudents.length < noAttendanceLimit) {
        noAttendanceStudents.push({ user, attendanceDays, completeDays, leaveDays, totalMinutes: minutes });
      }
      noAttendanceCount += 1;
    }
  }

  return {
    studentCount: roster.length,
    studentsWithAttendanceCount,
    totalAttendanceDays,
    totalCompleteDays,
    totalLeaveDays,
    totalMinutes,
    noAttendanceCount,
    noAttendanceStudents,
    monthlyAttendanceCounts,
  };
}

export type UserMonthDay = {
  day: number;
  workDateISO: string;
  isWeekend: boolean;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  workMinutes: number | null;
  leaveType: "SICK" | "PERSONAL" | "HOLIDAY" | null;
  moneySummary: DailyMoneySummary | null;
};

// รายละเอียดรายบุคคล: แถวรายวันทั้งเดือน (ลงเวลา + วันที่ลาโดยไม่มีลงเวลา)
export async function getUserMonthlyDetail(
  userId: string,
  month: number,
  year: number,
  academicTermId?: string,
) {
  const user = await findReportStudent(userId, academicTermId);
  if (!user) return null;

  const range = monthRange(year, month);
  const term = academicTermId
    ? await findReportAcademicTerm(academicTermId)
    : null;
  const leaveRange = academicTermId
    ? term
      ? intersectDateRangeWithTerm(range, term)
      : null
    : range;
  const attendanceRange = academicTermId
    ? term
      ? intersectDateRangeWithTerm(range, term)
      : null
    : range;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const [attendances, leaves] = await Promise.all([
    attendanceRange
      ? listUserMonthlyDetailAttendance(userId, attendanceRange, academicTermId)
      : [],
    leaveRange
      ? listUserMonthlyDetailLeaves(userId, leaveRange)
      : [],
  ]);

  const byDate = new Map(
    attendances.map((a) => [a.workDate.toISOString().slice(0, 10), a]),
  );

  // วันที่ลาที่อยู่ในเดือนนี้ (ใช้ทำกราฟ + แถวตาราง)
  const leaveByDate = new Map<string, "SICK" | "PERSONAL" | "HOLIDAY">();
  for (const l of leaves) {
    const leaveStart = leaveRange?.gte ?? range.gte;
    const leaveEnd = leaveRange?.lt ?? range.lt;
    const start = l.startDate < leaveStart ? leaveStart : l.startDate;
    const end =
      l.endDate >= leaveEnd ? new Date(leaveEnd.getTime() - 1) : l.endDate;
    for (let t = start.getTime(); t <= end.getTime(); t += 86400000) {
      leaveByDate.set(new Date(t).toISOString().slice(0, 10), l.type);
    }
  }

  const days: UserMonthDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const att = byDate.get(iso) ?? null;
    days.push({
      day: d,
      workDateISO: iso,
      isWeekend: [0, 6].includes(
        new Date(Date.UTC(year, month - 1, d)).getUTCDay(),
      ),
      checkInAt: att?.checkInAt ?? null,
      checkOutAt: att?.checkOutAt ?? null,
      workMinutes: att
        ? (att.workMinutes ??
          (att.checkOutAt
            ? minutesBetween(att.checkInAt, att.checkOutAt)
            : null))
        : null,
      leaveType: leaveByDate.get(iso) ?? null,
      moneySummary: att ? summarizeDailyMoney(att.money) : null,
    });
  }

  const attendanceDays = attendances.length;
  const completeDays = attendances.filter((a) => a.checkOutAt).length;
  const totalMinutes = days.reduce((sum, d) => sum + (d.workMinutes ?? 0), 0);
  const leaveDays = days.filter((d) => !d.checkInAt && d.leaveType).length;
  const leaveTypes = [...new Set(leaves.map((l) => l.type))];
  // ยอดใช้เงินรวมเดือนนี้ (นับเฉพาะวันที่สรุปยอดได้)
  const totalSpent = centsToAmount(
    days.reduce(
      (sum, d) =>
        sum + (d.moneySummary?.complete ? amountToCents(d.moneySummary.totalSpent) : 0),
      0,
    ),
  );

  return {
    user,
    month,
    year,
    daysInMonth,
    days,
    attendances: attendances.map((a) => ({
      workDateISO: a.workDate.toISOString().slice(0, 10),
      checkInAt: a.checkInAt,
      checkOutAt: a.checkOutAt,
      workMinutes:
        a.workMinutes ??
        (a.checkOutAt ? minutesBetween(a.checkInAt, a.checkOutAt) : null),
      checkInPhotoUrl: availablePhotoUrl(a.checkInPhotoUrl, a.checkInAt),
      checkOutPhotoUrl: availablePhotoUrl(a.checkOutPhotoUrl, a.checkOutAt),
    })),
    leaves: leaves.map((l) => ({
      type: l.type,
      startDateISO: (l.startDate < (leaveRange?.gte ?? range.gte)
        ? leaveRange?.gte ?? range.gte
        : l.startDate).toISOString().slice(0, 10),
      endDateISO: (l.endDate >= (leaveRange?.lt ?? range.lt)
        ? new Date((leaveRange?.lt ?? range.lt).getTime() - 1)
        : l.endDate).toISOString().slice(0, 10),
    })),
    totals: {
      attendanceDays,
      completeDays,
      totalMinutes,
      leaveDays,
      leaveTypes,
      totalSpent,
      averageMinutes:
        attendanceDays > 0 ? Math.round(totalMinutes / attendanceDays) : 0,
    },
  };
}
