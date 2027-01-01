import { prisma } from "@/lib/db";
import type { Prisma } from "@/app/generated/prisma/client";
import { currentEnrollmentSelect, enrollmentSelectForTerm, withEnrollmentView } from "@/repositories/enrollment-view";

export type MonthlyFinanceFilter = {
  shopCode?: string;
  gradeLevel?: number;
  section?: string;
  query?: string;
};

export function listMonthlyFinanceEntries(range: {
  gte: Date;
  lt: Date;
}, academicTermId?: string, filter?: MonthlyFinanceFilter) {
  const enrollmentFilter = academicTermId
    ? {
        academicTermId,
        ...(filter?.shopCode ? { branch: { name: filter.shopCode } } : {}),
        ...(filter?.gradeLevel || filter?.section
          ? {
              classGroup: {
                ...(filter.gradeLevel ? { yearLevel: filter.gradeLevel } : {}),
                ...(filter.section ? { section: filter.section } : {}),
              },
            }
          : {}),
      }
    : undefined;

  return prisma.moneyEntry.findMany({
    where: {
      attendance: {
        ...(academicTermId ? { academicTermId } : {}),
        user: {
          role: "STUDENT",
          ...(enrollmentFilter ? { enrollments: { some: enrollmentFilter } } : {}),
          ...(filter?.query
            ? {
                OR: [
                  { firstName: { contains: filter.query, mode: "insensitive" } },
                  { lastName: { contains: filter.query, mode: "insensitive" } },
                  { studentId: { contains: filter.query, mode: "insensitive" } },
                  { employeeCode: { contains: filter.query, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        workDate: range,
      },
    },
    select: {
      attendanceId: true,
      direction: true,
      moneyType: true,
      amount: true,
      attendance: {
        select: {
          workDate: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              studentId: true,
              ...(academicTermId ? enrollmentSelectForTerm(academicTermId) : currentEnrollmentSelect),
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  }).then((entries) => entries.map((entry) => ({
    ...entry,
    attendance: {
      ...entry.attendance,
      user: withEnrollmentView(entry.attendance.user),
    },
  })));
}

export function listMyMoneyEntries(
  userId: string,
  range: { gte: Date; lt: Date },
  academicTermId?: string,
) {
  return prisma.moneyEntry.findMany({
    where: {
      attendance: {
        userId,
        workDate: range,
        ...(academicTermId ? { academicTermId } : {}),
      },
    },
    include: { attendance: { select: { workDate: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export function listMyDailyMoneyAttendances(
  userId: string,
  range: { gte: Date; lt: Date },
  academicTermId?: string,
) {
  return prisma.attendance.findMany({
    where: { userId, workDate: range, ...(academicTermId ? { academicTermId } : {}) },
    select: {
      workDate: true,
      money: {
        select: { moneyType: true, direction: true, amount: true },
      },
    },
    orderBy: { workDate: "desc" },
  });
}

export async function listAdminMoneyEntries(
  where: Prisma.MoneyEntryWhereInput,
  skip: number,
  take: number,
  academicTermId?: string,
) {
  const [items, total] = await Promise.all([
    prisma.moneyEntry.findMany({
      where,
      include: {
        attendance: {
          select: {
            workDate: true,
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                studentId: true,
                ...(academicTermId
                  ? enrollmentSelectForTerm(academicTermId)
                  : currentEnrollmentSelect),
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.moneyEntry.count({ where }),
  ]);
  return {
    items: items.map((item) => ({
      ...item,
      attendance: {
        ...item.attendance,
        user: withEnrollmentView(item.attendance.user),
      },
    })),
    total,
  };
}

export function sumAdminMoneyEntries(where: Prisma.MoneyEntryWhereInput) {
  return prisma.moneyEntry.groupBy({
    by: ["direction"],
    where,
    _sum: { amount: true },
  });
}
