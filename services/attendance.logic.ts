export type CheckOutRuleError =
  | "CHECK_IN_REQUIRED"
  | "ALREADY_CHECKED_OUT"
  | "INVALID_TIME_ORDER";

export type CheckInTermRuleError =
  | "NO_ACTIVE_TERM"
  | "NOT_ENROLLED_IN_ACTIVE_TERM";

export type CheckInTermDecision =
  | { error: CheckInTermRuleError }
  | { academicTermId: string };

export type CheckInTermDateError =
  | "TERM_DATE_RANGE_NOT_SET"
  | "TERM_NOT_STARTED"
  | "TERM_ENDED";

export function checkInTermDateError(
  workDate: Date,
  dateRange: { startDate: Date | null; endDate: Date | null },
): CheckInTermDateError | null {
  if (!dateRange.startDate || !dateRange.endDate) {
    return "TERM_DATE_RANGE_NOT_SET";
  }

  if (workDate < dateRange.startDate) {
    return "TERM_NOT_STARTED";
  }

  if (workDate > dateRange.endDate) {
    return "TERM_ENDED";
  }

  return null;
}

export type AttendanceMoneyInput = {
  cashAmount?: string;
  truemoneyAmount?: string;
};

export type AttendanceMoneyRow = {
  direction: "IN" | "OUT";
  amount: string;
  moneyType: "CASH" | "TRUEMONEY";
};

export function resolveCheckInTerm(
  academicTermId: string | null,
  hasEnrollment: boolean,
): CheckInTermDecision {
  if (!academicTermId) {
    return { error: "NO_ACTIVE_TERM" };
  }

  if (!hasEnrollment) {
    return { error: "NOT_ENROLLED_IN_ACTIVE_TERM" };
  }

  return { academicTermId };
}

export function buildMoneyRows(
  direction: AttendanceMoneyRow["direction"],
  input: AttendanceMoneyInput,
): AttendanceMoneyRow[] {
  return [
    ...(input.cashAmount
      ? [{ direction, amount: input.cashAmount, moneyType: "CASH" as const }]
      : []),
    ...(input.truemoneyAmount
      ? [{ direction, amount: input.truemoneyAmount, moneyType: "TRUEMONEY" as const }]
      : []),
  ];
}

export function associateMoneyRowsWithAttendance(
  attendanceId: string,
  rows: AttendanceMoneyRow[],
) {
  return rows.map((row) => ({ attendanceId, ...row }));
}

export function checkOutRuleError(
  attendance: {
    checkInAt: Date;
    checkOutAt: Date | null;
  } | null,
  now: Date,
): CheckOutRuleError | null {
  // ยังไม่มีรายการลงเวลาเข้า
  if (!attendance) {
    return "CHECK_IN_REQUIRED";
  }

  // ลงเวลาออกไปแล้ว
  if (attendance.checkOutAt) {
    return "ALREADY_CHECKED_OUT";
  }

  // เวลาลงออกต้องไม่อยู่ก่อนเวลาลงเข้า
  if (now < attendance.checkInAt) {
    return "INVALID_TIME_ORDER";
  }

  // ผ่านเงื่อนไขทั้งหมด
  return null;
}
