import { ApiError, handleError, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { bangkokDateKey } from "@/lib/format";
import { monthRange } from "@/lib/time";
import {
  buildAdminAttendanceFilter,
  listAdminAttendance,
} from "@/services/attendance.service";
import { getMonthlyReportOverview, getUserMonthlyDetail } from "@/services/admin-report.service";
import { buildAdminLeaveFilter, listAdminLeaves } from "@/services/leave.service";
import { amountToCents, centsToAmount } from "@/services/money-tracker.logic";
import { getMonthlyFinance, getMyDailyMoney } from "@/services/money-tracker.service";
import { getAcademicTerms } from "@/services/user.service";
import { adminLeavesQuerySchema, monthYear } from "@/validators/api";
import type { RequestController } from "@/controllers/controller-types";

type ExportKind = "overview" | "attendance" | "leaves" | "finance" | "hours";

function termMonths(start: Date, end: Date) {
  const first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  const months: Array<{ month: number; year: number }> = [];
  while (first <= last) {
    months.push({ month: first.getUTCMonth() + 1, year: first.getUTCFullYear() });
    first.setUTCMonth(first.getUTCMonth() + 1);
  }
  return months;
}

const hours = (minutes: number) => `${Math.floor(minutes / 60)} ชม. ${minutes % 60} น.`;
const userName = (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`;
const isDateKey = (value: string) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const exportAdminReportController: RequestController = async (request) => {
  try {
    await requireUser("ADMIN");
    const query = new URL(request.url).searchParams;
    const kind = query.get("kind") as ExportKind | null;
    if (!kind || !["overview", "attendance", "leaves", "finance", "hours"].includes(kind)) {
      throw new ApiError(400, "ประเภทข้อมูลส่งออกไม่ถูกต้อง", "VALIDATION_ERROR");
    }
    const termId = query.get("academicTermId") ?? "";
    const terms = await getAcademicTerms();
    const term = terms.find((item) => item.id === termId);
    if (!term) throw new ApiError(400, "กรุณาเลือกภาคเรียน", "VALIDATION_ERROR");

    const scope = query.get("scope") === "month" ? "month" : "term";
    const requestedMonth = Number(query.get("month"));
    const requestedYear = Number(query.get("year"));
    const months = scope === "month" && Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12 && Number.isInteger(requestedYear)
      ? [{ month: requestedMonth, year: requestedYear }]
      : term.startDate && term.endDate ? termMonths(term.startDate, term.endDate) : [];
    const userId = query.get("userId") || undefined;
    const shopCode = query.get("shopCode") || undefined;
    const gradeLevelRaw = Number(query.get("gradeLevel"));
    const gradeLevel = Number.isInteger(gradeLevelRaw) && gradeLevelRaw > 0 ? gradeLevelRaw : undefined;
    const section = query.get("section") || undefined;
    const search = query.get("q")?.trim().toLocaleLowerCase();
    const matches = (user: { id: string; firstName: string; lastName: string; studentId?: string | null; shopCode?: string | null; yearLevel?: number | null; section?: string | null }) =>
      (!userId || user.id === userId) && (!shopCode || user.shopCode === shopCode) &&
      (!gradeLevel || user.yearLevel === gradeLevel) && (!section || user.section === section) &&
      (!search || `${user.firstName} ${user.lastName} ${user.studentId ?? ""}`.toLocaleLowerCase().includes(search));

    let headers: string[];
    let rows: Array<Array<string | number>>;

    if (kind === "attendance") {
      headers = ["ชื่อ", "รหัส", "ร้าน", "วันที่", "เช็กอิน", "เช็กเอาท์", "ชั่วโมงทำงาน", "สถานะ"];
      const selectedDate = scope === "month" ? query.get("date") : null;
      const startDate = query.get("startDate");
      const endDate = query.get("endDate");
      if (Boolean(startDate) !== Boolean(endDate) || (startDate && endDate && (!isDateKey(startDate) || !isDateKey(endDate) || startDate > endDate))) {
        throw new ApiError(400, "ช่วงวันที่ไม่ถูกต้อง", "VALIDATION_ERROR");
      }
      const statusValue = query.get("status");
      const status = statusValue === "complete" || statusValue === "working" || statusValue === "missed" ? statusValue : undefined;
      const range = startDate && endDate
        ? { gte: new Date(`${startDate}T00:00:00.000Z`), lt: new Date(new Date(`${endDate}T00:00:00.000Z`).getTime() + 86_400_000) }
        : selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
        ? { gte: new Date(`${selectedDate}T00:00:00.000Z`), lt: new Date(new Date(`${selectedDate}T00:00:00.000Z`).getTime() + 86_400_000) }
        : scope === "month" && months[0] ? monthRange(months[0].year, months[0].month) : term.startDate && term.endDate
        ? { gte: term.startDate, lt: new Date(term.endDate.getTime() + 86_400_000) }
        : undefined;
      const where = await buildAdminAttendanceFilter({
        ...(range ? { monthRange: range } : {}), academicTermId: term.id, shopCode,
        gradeLevel, section, query: search, status,
        today: new Date(`${bangkokDateKey()}T00:00:00.000Z`),
      });
      const { items } = await listAdminAttendance(where, 0, 20_000, "asc", term.id);
      const dateFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "2-digit", month: "2-digit", year: "numeric" });
      const timeFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
      const today = bangkokDateKey();
      rows = items.map((item) => [
        userName(item.user), item.user.studentId ?? "–", item.user.shopCode ?? "–", dateFmt.format(item.workDate),
        timeFmt.format(item.checkInAt), item.checkOutAt ? timeFmt.format(item.checkOutAt) : "–",
        item.workMinutes == null ? "–" : hours(item.workMinutes),
        item.checkOutAt ? "ครบ" : item.workDate.toISOString().slice(0, 10) === today ? "กำลังทำงาน" : "ไม่ได้เช็กเอาท์",
      ]);
    } else if (kind === "leaves") {
      headers = ["ชื่อ", "รหัสนักศึกษา", "ร้าน", "ประเภท", "วันที่", "เหตุผล", "บันทึกเมื่อ"];
      const leaveType = query.get("type");
      const type = leaveType === "SICK" || leaveType === "PERSONAL" || leaveType === "HOLIDAY" ? leaveType : undefined;
      const where = await buildAdminLeaveFilter({ academicTermId: term.id, userId, shopCode, gradeLevel, section, q: search, type, ...(scope === "month" && months[0] ? months[0] : {}) });
      const { items } = await listAdminLeaves(where, 0, 20_000, term.id);
      const typeLabel = { SICK: "ลาป่วย", PERSONAL: "ลากิจ", HOLIDAY: "วันหยุด" } as const;
      const dateFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "2-digit", month: "2-digit", year: "numeric" });
      rows = items.map((item) => [userName(item.user), item.user.studentId ?? "–", item.user.shopCode ?? "–", typeLabel[item.type], `${dateFmt.format(item.startDate)} – ${dateFmt.format(item.endDate)}`, item.reason ?? "–", dateFmt.format(item.createdAt)]);
    } else if (kind === "finance") {
      if (userId) {
        headers = ["วันที่", "เอาเข้า สด", "เอาเข้า TrueMoney", "เอาเข้ารวม", "คงเหลือ สด", "คงเหลือ TrueMoney", "คงเหลือรวม", "ใช้ไป สด", "ใช้ไป TrueMoney", "ใช้ไปรวม"];
        const daily = await Promise.all(months.map((month) => getMyDailyMoney(userId, month.month, month.year, term.id)));
        const dateFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short" });
        rows = daily.flatMap((result) => result.days.map((day) => [dateFmt.format(new Date(`${day.dateISO}T00:00:00.000Z`)), day.summary.CASH.in, day.summary.TRUEMONEY.in, day.inTotal, day.summary.CASH.out, day.summary.TRUEMONEY.out, day.outTotal, day.summary.complete ? day.summary.CASH.spent : "–", day.summary.complete ? day.summary.TRUEMONEY.spent : "–", day.summary.complete ? day.summary.totalSpent : "–"]));
      } else {
        headers = ["ชื่อ", "รหัส", "ร้าน", "เอาเข้า สด", "เอาเข้า TrueMoney", "เอาเข้ารวม", "คงเหลือ สด", "คงเหลือ TrueMoney", "คงเหลือรวม", "ใช้ไป สด", "ใช้ไป TrueMoney", "ใช้ไปรวม", "สัดส่วน"];
        const aggregate = new Map<string, { user: { id: string; firstName: string; lastName: string; studentId: string | null; shopCode: string | null }; inCash: number; inTrue: number; inTotal: number; outCash: number; outTrue: number; outTotal: number; spentCash: number; spentTrue: number; spentTotal: number }>();
        for (const month of months) {
          const result = await getMonthlyFinance(month.month, month.year, term.id, { shopCode, gradeLevel, section, query: search });
          for (const entry of result.users) {
            if (!matches(entry.user)) continue;
            const acc = aggregate.get(entry.user.id) ?? { user: entry.user, inCash: 0, inTrue: 0, inTotal: 0, outCash: 0, outTrue: 0, outTotal: 0, spentCash: 0, spentTrue: 0, spentTotal: 0 };
            for (const key of ["inCash", "inTrue", "inTotal", "outCash", "outTrue", "outTotal", "spentCash", "spentTrue", "spentTotal"] as const) acc[key] += amountToCents(entry[key]);
            aggregate.set(entry.user.id, acc);
          }
        }
        const money = (value: number) => centsToAmount(value);
        rows = [...aggregate.values()].map((entry) => [userName(entry.user), entry.user.studentId ?? "–", entry.user.shopCode ?? "–", money(entry.inCash), money(entry.inTrue), money(entry.inTotal), money(entry.outCash), money(entry.outTrue), money(entry.outTotal), money(entry.spentCash), money(entry.spentTrue), money(entry.spentTotal), entry.inTotal ? `${Math.round(entry.spentTotal / entry.inTotal * 100)}%` : "–"]);
      }
    } else {
      if (kind === "hours" && userId) {
        headers = ["วันที่", "เช็กอิน", "เช็กเอาท์", "ชั่วโมงรวม", "สถานะ"];
        const detail = await Promise.all(months.map((month) => getUserMonthlyDetail(userId, month.month, month.year, term.id)));
        const clock = (date: Date | null) => date ? new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(date) : "–";
        const dayFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" });
        const leaveText = { SICK: "ลาป่วย", PERSONAL: "ลากิจ", HOLIDAY: "วันหยุด" } as const;
        rows = detail.flatMap((result) => result?.days.filter((day) => day.checkInAt || day.leaveType).map((day) => [dayFmt.format(new Date(`${day.workDateISO}T00:00:00.000Z`)), clock(day.checkInAt), clock(day.checkOutAt), day.workMinutes == null ? "–" : hours(day.workMinutes), day.checkInAt ? day.checkOutAt ? "ครบ" : "ไม่ได้เช็กเอาท์" : day.leaveType ? leaveText[day.leaveType] : "ยังไม่เช็กอิน"]) ?? []);
      } else {
        headers = ["ชื่อ", "รหัส", "ร้าน", "วันฝึก", "ครบกะ", "วันลา", "ชั่วโมงรวม"];
        const aggregate = new Map<string, { user: { id: string; firstName: string; lastName: string; studentId: string | null; shopCode: string | null }; attendanceDays: number; completeDays: number; leaveDays: number; totalMinutes: number }>();
        for (const month of months) {
          const result = await getMonthlyReportOverview(month.month, month.year, { academicTermId: term.id, includeInactive: true, shopCode, gradeLevel, section });
          for (const item of result.rows) {
            if (!matches(item.user)) continue;
            const acc = aggregate.get(item.user.id) ?? { user: item.user, attendanceDays: 0, completeDays: 0, leaveDays: 0, totalMinutes: 0 };
            acc.attendanceDays += item.attendanceDays; acc.completeDays += item.completeDays; acc.leaveDays += item.leaveDays; acc.totalMinutes += item.totalMinutes;
            aggregate.set(item.user.id, acc);
          }
        }
        const people = [...aggregate.values()];
        if (kind === "overview") {
          const financeByMonth = await Promise.all(months.map((month) => getMonthlyFinance(month.month, month.year, term.id, { shopCode, gradeLevel, section, query: search })));
          const totalIn = financeByMonth.reduce((sum, month) => sum + month.users.filter((row) => matches(row.user)).reduce((inner, row) => inner + amountToCents(row.inTotal), 0), 0);
          const totalSpent = financeByMonth.reduce((sum, month) => sum + month.users.filter((row) => matches(row.user)).reduce((inner, row) => inner + amountToCents(row.spentTotal), 0), 0);
          headers = ["ตัวชี้วัด", "ค่า"];
          const active = people.filter((item) => item.attendanceDays > 0).length;
          rows = [["นักศึกษา", people.length], ["มีประวัติเข้าฝึก", active], ["วันฝึกทั้งหมด", people.reduce((sum, item) => sum + item.attendanceDays, 0)], ["ชั่วโมงฝึกสะสม", hours(people.reduce((sum, item) => sum + item.totalMinutes, 0))], ["วันลา / วันหยุด", people.reduce((sum, item) => sum + item.leaveDays, 0)], ["เงินเอาเข้ารวม", centsToAmount(totalIn)], ["ใช้ไปรวม", centsToAmount(totalSpent)]];
        } else {
          rows = people.map((item) => [userName(item.user), item.user.studentId ?? "–", item.user.shopCode ?? "–", item.attendanceDays, item.completeDays, item.leaveDays, hours(item.totalMinutes)]);
        }
      }
    }

    return json({ headers, rows, term: { academicYear: term.academicYear, semester: term.semester }, scope });
  } catch (error) {
    return handleError(error);
  }
};

const LEAVE_TYPE_LABEL = {
  SICK: "ลาป่วย",
  PERSONAL: "ลากิจ",
  HOLIDAY: "วันหยุด",
} as const;

const leaveDateFormat = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const leaveDateTimeFormat = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export const exportAdminLeavesController: RequestController = async (request) => {
  try {
    await requireUser("ADMIN");
    const query = new URL(request.url).searchParams;
    const filters = adminLeavesQuerySchema.parse(Object.fromEntries(query));
    const monthYearFilter =
      query.has("month") || query.has("year") ? monthYear(query) : undefined;
    const where = await buildAdminLeaveFilter({
      type: filters.type,
      month: monthYearFilter?.month,
      year: monthYearFilter?.year,
      userId: filters.userId,
      shopCode: filters.shopCode,
      gradeLevel: filters.gradeLevel,
      section: filters.section,
      academicTermId: filters.academicTermId,
      q: filters.q,
    });

    const { items } = await listAdminLeaves(
      where,
      0,
      20_000,
      filters.academicTermId,
    );
    const rows = items.map((leave) => [
      `${leave.user.firstName} ${leave.user.lastName}`,
      leave.user.studentId ?? "–",
      leave.user.shopCode ?? "–",
      LEAVE_TYPE_LABEL[leave.type],
      `${leaveDateFormat.format(leave.startDate)} – ${leaveDateFormat.format(leave.endDate)}`,
      leave.reason ?? "–",
      leaveDateTimeFormat.format(leave.createdAt),
    ]);
    const csv = "\uFEFF" + [
      ["ชื่อ", "รหัสนักศึกษา", "ร้าน", "ประเภท", "วันที่", "เหตุผล", "บันทึกเมื่อ"],
      ...rows,
    ].map((row) => row.map(csvCell).join(",")).join("\r\n");

    const label = monthYearFilter
      ? `${monthYearFilter.year}-${String(monthYearFilter.month).padStart(2, "0")}`
      : "all";
    const filename = `การลา_${label}.csv`;
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="leaves-${label}.csv"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleError(error);
  }
};
