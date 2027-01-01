import { prisma } from "@/lib/db";
import { Prisma } from "@/app/generated/prisma/client";
import { currentEnrollmentSelect, withEnrollmentView } from "@/repositories/enrollment-view";

function reportUserSelect(academicTermId?: string) {
  const enrollmentSelection = academicTermId
    ? {
        enrollments: {
          where: { academicTermId },
          take: 1,
          select: {
            academicTerm: { select: { academicYear: true, semester: true } },
            branch: { select: { name: true } },
            classGroup: { select: { programLevel: true, yearLevel: true, section: true } },
          },
        },
      }
    : currentEnrollmentSelect;
  return {
  id: true,
  firstName: true,
  lastName: true,
  studentId: true,
  employeeCode: true,
  ...enrollmentSelection,
  } as const;
}

export function listReportRoster(where: Prisma.UserWhereInput, academicTermId: string) {
  return prisma.user.findMany({
    where,
    select: reportUserSelect(academicTermId),
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  }).then((users) => users.map(withEnrollmentView));
}

export function listActiveReportShopCodes() {
  return prisma.user.findMany({
    where: { role: "STUDENT", isActive: true },
    select: currentEnrollmentSelect,
  }).then((users) => [...new Set(users.flatMap((user) => user.enrollments[0]?.branch.name ?? []))]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name })));
}

export function listReportAcademicTerms() {
  return prisma.academicTerm.findMany({
    select: {
      id: true,
      academicYear: true,
      semester: true,
      startDate: true,
      endDate: true,
      isActive: true,
    },
    orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
  });
}

export function findReportAcademicTerm(academicTermId: string) {
  return prisma.academicTerm.findUnique({
    where: { id: academicTermId },
    select: { startDate: true, endDate: true },
  });
}

export function listReportShopCodesForTerm(academicTermId: string) {
  return prisma.branch.findMany({
    where: { enrollments: { some: { academicTermId, user: { role: "STUDENT", isActive: true } } } },
    select: { name: true },
    orderBy: { name: "asc" },
  });
}

export function listDailyReportAttendance(
  ids: string[],
  workDate: Date,
  academicTermId: string,
) {
  return prisma.attendance.findMany({
    where: { userId: { in: ids }, workDate, academicTermId },
    select: {
      userId: true,
      checkInAt: true,
      checkOutAt: true,
      workMinutes: true,
      checkInPhotoUrl: true,
      checkOutPhotoUrl: true,
      money: {
        select: { moneyType: true, direction: true, amount: true },
      },
    },
  });
}

export function listDailyReportLeaves(ids: string[], workDate: Date) {
  return prisma.leave.findMany({
    where: {
      userId: { in: ids },
      startDate: { lte: workDate },
      endDate: { gte: workDate },
    },
    select: { userId: true, type: true },
  });
}

export function listMonthlyReportAttendance(
  ids: string[],
  range: { gte: Date; lt: Date },
  academicTermId: string,
) {
  return prisma.attendance.findMany({
    where: { userId: { in: ids }, workDate: range, academicTermId },
    select: {
      userId: true,
      checkInAt: true,
      checkOutAt: true,
      workMinutes: true,
    },
  });
}

export async function listMonthlyReportAttendanceSummary(
  ids: string[],
  range: { gte: Date; lt: Date },
  academicTermId: string,
) {
  if (ids.length === 0) return [];

  const rows = await prisma.$queryRaw<Array<{
    userId: string;
    attendanceDays: number;
    completeDays: number;
    totalMinutes: number;
  }>>(Prisma.sql`
    SELECT
      "userId",
      COUNT(*)::int AS "attendanceDays",
      COUNT(*) FILTER (WHERE "checkOutAt" IS NOT NULL)::int AS "completeDays",
      COALESCE(
        SUM(
          CASE
            WHEN "checkOutAt" IS NOT NULL THEN COALESCE(
              "workMinutes",
              FLOOR(EXTRACT(EPOCH FROM ("checkOutAt" - "checkInAt")) / 60)::int
            )
            ELSE 0
          END
        ),
        0
      )::int AS "totalMinutes"
    FROM "Attendance"
    WHERE "userId" IN (${Prisma.join(ids)})
      AND "workDate" >= ${range.gte}
      AND "workDate" < ${range.lt}
      AND "academicTermId" = ${academicTermId}
    GROUP BY "userId"
  `);

  return rows;
}

export async function listTermDashboardAttendanceSummary(
  ids: string[],
  range: { gte: Date; lt: Date },
  academicTermId: string,
) {
  if (ids.length === 0) return [];

  return prisma.$queryRaw<Array<{
    userId: string;
    monthKey: string;
    attendanceDays: number;
    completeDays: number;
    totalMinutes: number;
  }>>(Prisma.sql`
    SELECT
      "userId",
      TO_CHAR("workDate", 'YYYY-MM') AS "monthKey",
      COUNT(*)::int AS "attendanceDays",
      COUNT(*) FILTER (WHERE "checkOutAt" IS NOT NULL)::int AS "completeDays",
      COALESCE(
        SUM(
          CASE
            WHEN "checkOutAt" IS NOT NULL THEN COALESCE(
              "workMinutes",
              FLOOR(EXTRACT(EPOCH FROM ("checkOutAt" - "checkInAt")) / 60)::int
            )
            ELSE 0
          END
        ),
        0
      )::int AS "totalMinutes"
    FROM "Attendance"
    WHERE "userId" IN (${Prisma.join(ids)})
      AND "workDate" >= ${range.gte}
      AND "workDate" < ${range.lt}
      AND "academicTermId" = ${academicTermId}
    GROUP BY "userId", TO_CHAR("workDate", 'YYYY-MM')
  `);
}

export function listMonthlyReportLeaves(
  ids: string[],
  range: { gte: Date; lt: Date },
) {
  return prisma.leave.findMany({
    where: {
      userId: { in: ids },
      startDate: { lt: range.lt },
      endDate: { gte: range.gte },
    },
    select: { userId: true, startDate: true, endDate: true },
  });
}

export function findReportStudent(userId: string, academicTermId?: string) {
  return prisma.user.findFirst({
    where: {
      id: userId,
      role: "STUDENT",
      ...(academicTermId ? { enrollments: { some: { academicTermId } } } : {}),
    },
    select: reportUserSelect(academicTermId),
  }).then((user) => user ? withEnrollmentView(user) : null);
}

export function listUserMonthlyDetailAttendance(
  userId: string,
  range: { gte: Date; lt: Date },
  academicTermId?: string,
) {
  return prisma.attendance.findMany({
    where: { userId, workDate: range, ...(academicTermId ? { academicTermId } : {}) },
    select: {
      workDate: true,
      checkInAt: true,
      checkOutAt: true,
      workMinutes: true,
      checkInPhotoUrl: true,
      checkOutPhotoUrl: true,
      money: {
        select: { moneyType: true, direction: true, amount: true },
      },
    },
    orderBy: { workDate: "asc" },
  });
}

export function listUserMonthlyDetailLeaves(
  userId: string,
  range: { gte: Date; lt: Date },
) {
  return prisma.leave.findMany({
    where: {
      userId,
      startDate: { lt: range.lt },
      endDate: { gte: range.gte },
    },
    select: { type: true, startDate: true, endDate: true },
    orderBy: { startDate: "asc" },
  });
}
