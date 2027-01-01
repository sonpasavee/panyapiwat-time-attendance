import { prisma } from "@/lib/db";
import type { Prisma } from "@/app/generated/prisma/client";
import { currentEnrollmentSelect, enrollmentSelectForTerm, withEnrollmentView } from "@/repositories/enrollment-view";

export function createAttendance(data: Prisma.AttendanceCreateArgs["data"]) {
  return prisma.attendance.create({
    data,
    include: { money: true },
  });
}

export function findActiveAcademicTerm() {
  return prisma.academicTerm.findFirst({
    where: { isActive: true },
    select: { id: true, startDate: true, endDate: true },
  });
}

export function hasEnrollmentInAcademicTerm(
  userId: string,
  academicTermId: string,
) {
  return prisma.studentEnrollment.findUnique({
    where: { userId_academicTermId: { userId, academicTermId } },
    select: { id: true },
  }).then(Boolean);
}

export function findAttendanceByUserAndDate(userId: string, workDate: Date) {
  return prisma.attendance.findUnique({
    where: { userId_workDate: { userId, workDate } },
  });
}

export function checkoutAttendance(
  id: string,
  data: Prisma.AttendanceUpdateManyMutationInput,
  createMoneyEntries: (
    attendanceId: string,
  ) => Prisma.MoneyEntryCreateManyInput[],
) {
  return prisma.$transaction(async (tx) => {
    const changed = await tx.attendance.updateMany({
      where: { id, checkOutAt: null },
      data,
    });

    if (changed.count !== 1) return null;

    await tx.moneyEntry.createMany({ data: createMoneyEntries(id) });

    return tx.attendance.findUniqueOrThrow({
      where: { id },
      include: { money: true },
    });
  });
}

export async function listMyAttendance(
  where: Prisma.AttendanceWhereInput,
  countWhere: Prisma.AttendanceWhereInput,
  skip: number,
  take: number,
) {
  const [items, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      include: { money: true },
      orderBy: { workDate: "desc" },
      skip,
      take,
    }),
    prisma.attendance.count({ where: countWhere }),
  ]);
  return { items, total };
}

export function findAttendanceByUserAndDateWithMoney(
  userId: string,
  workDate: Date,
) {
  return prisma.attendance.findUnique({
    where: { userId_workDate: { userId, workDate } },
    include: { money: true },
  });
}

// รับกะที่ยังไม่เช็กเอาท์ ซึ่งอาจเริ่มเมื่อวานและเพิ่งข้ามเที่ยงคืน
export function findLatestOpenAttendance(userId: string, since: Date) {
  return prisma.attendance.findFirst({
    where: {
      userId,
      checkOutAt: null,
      checkInAt: { gte: since },
    },
    orderBy: { checkInAt: "desc" },
  });
}

export function findLatestOpenAttendanceWithMoney(userId: string, since: Date) {
  return prisma.attendance.findFirst({
    where: {
      userId,
      checkOutAt: null,
      checkInAt: { gte: since },
    },
    include: { money: true },
    orderBy: { checkInAt: "desc" },
  });
}

export function findAttendanceByIdAndUser(id: string, userId: string) {
  return prisma.attendance.findFirst({
    where: { id, userId },
    include: { money: true },
  });
}

export async function listAdminAttendance(
  where: Prisma.AttendanceWhereInput,
  skip: number,
  take: number,
  sort: "asc" | "desc",
  academicTermId?: string,
) {
  const [items, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      include: {
        money: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            studentId: true,
            employeeCode: true,
            ...(academicTermId ? enrollmentSelectForTerm(academicTermId) : currentEnrollmentSelect),
          },
        },
      },
      // Keep records within each day ordered by the actual check-in time.
      // The caller applies skip/take after this ordering, so pagination stays consistent.
      orderBy: [{ workDate: sort }, { checkInAt: sort }, { id: sort }],
      skip,
      take,
    }),
    prisma.attendance.count({ where }),
  ]);
  return {
    items: items.map((item) => ({ ...item, user: withEnrollmentView(item.user) })),
    total,
  };
}

export function listAdminAttendanceStatusRows(where: Prisma.AttendanceWhereInput) {
  return prisma.attendance.findMany({
    where,
    select: { workDate: true, checkOutAt: true },
  });
}

export function countAttendance(where: Prisma.AttendanceWhereInput) {
  return prisma.attendance.count({ where });
}

export async function countCheckOutMoods(where: Prisma.AttendanceWhereInput) {
  const checkedOutWhere = { AND: [where, { checkOutAt: { not: null } }] } satisfies Prisma.AttendanceWhereInput;
  const rows = await prisma.attendance.groupBy({
    by: ["checkOutMood"],
    where: checkedOutWhere,
    _count: { _all: true },
  });
  const good = rows.find((row) => row.checkOutMood === "GOOD")?._count._all ?? 0;
  const neutral = rows.find((row) => row.checkOutMood === "NEUTRAL")?._count._all ?? 0;
  const notGood = rows.find((row) => row.checkOutMood === "NOT_GOOD")?._count._all ?? 0;
  const noMood = rows.find((row) => row.checkOutMood === null)?._count._all ?? 0;
  return { good, neutral, notGood, noMood, answered: good + neutral + notGood };
}

export async function getStudentMoodStats(userId: string, academicTermId: string) {
  const where = {
    userId,
    academicTermId,
    checkOutAt: { not: null },
  } satisfies Prisma.AttendanceWhereInput;
  const [checkedOutCount, moodRows, recent] = await Promise.all([
    prisma.attendance.count({ where }),
    prisma.attendance.groupBy({ by: ["checkOutMood"], where, _count: { _all: true } }),
    prisma.attendance.findMany({
      where,
      select: { workDate: true, checkOutAt: true, checkOutMood: true },
      orderBy: { checkOutAt: "desc" },
      take: 5,
    }),
  ]);
  const countFor = (mood: "GOOD" | "NEUTRAL" | "NOT_GOOD") =>
    moodRows.find((row) => row.checkOutMood === mood)?._count._all ?? 0;
  return {
    checkedOutCount,
    answeredCount: countFor("GOOD") + countFor("NEUTRAL") + countFor("NOT_GOOD"),
    counts: { good: countFor("GOOD"), neutral: countFor("NEUTRAL"), notGood: countFor("NOT_GOOD") },
    recent,
  };
}

export function countMonthlyAttendanceDays(range: {
  gte: Date;
  lt: Date;
}, academicTermId?: string) {
  return prisma.attendance.groupBy({
    by: ["userId"],
    where: {
      workDate: range,
      ...(academicTermId ? { academicTermId } : {}),
      user: {
        role: "STUDENT",
        isActive: true,
      },
    },
    _count: { _all: true },
  });
}

export function findAdminAttendanceById(id: string, academicTermId?: string) {
  return prisma.attendance.findUnique({
    where: { id },
    include: {
      money: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          studentId: true,
          employeeCode: true,
          ...(academicTermId ? enrollmentSelectForTerm(academicTermId) : currentEnrollmentSelect),
        },
      },
    },
  }).then((item) => item ? { ...item, user: withEnrollmentView(item.user) } : null);
}

export async function listUserAttendance(
  userId: string,
  skip: number,
  take: number,
) {
  const where = { userId };
  const [items, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      include: { money: true },
      orderBy: { workDate: "desc" },
      skip,
      take,
    }),
    prisma.attendance.count({ where }),
  ]);
  return { items, total };
}
