import Link from "next/link";

import { requireStudentPage } from "@/lib/page-auth";
import { bangkokDateKey, formatDate, formatMinutes, formatSpent, formatTime } from "@/lib/format";
import { monthYear, pagination } from "@/validators/api";
import { monthRange } from "@/lib/time";
import { listMyAttendance } from "@/services/attendance.service";
import { getAcademicTerms } from "@/services/user.service";
import { canShiftMonthWithinTerm, clampMonthToTerm, defaultAcademicTermId } from "@/services/academic-term.logic";
import { summarizeDailyMoney } from "@/services/money-tracker.logic";

import Pager from "../../components/pager";
import AutoSubmitFilterForm from "../../components/auto-submit-filter-form";
import { Badge, Card } from "../../components/ui";

export const instant = false;

type SearchParams = {
  page?: string | string[];
  pageSize?: string | string[];
  month?: string | string[];
  year?: string | string[];
  academicTermId?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const weekdayLong = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  weekday: "long",
});
const dayNum = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
});
const monthShort = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  month: "short",
});
const monthLong = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  month: "long",
  year: "numeric",
});

function MonthNavigator({
  basePath,
  month,
  year,
  academicTermId,
  canGoPrevious,
  canGoNext,
}: {
  basePath: string;
  month: number;
  year: number;
  academicTermId?: string;
  canGoPrevious: boolean;
  canGoNext: boolean;
}) {
  const prev = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
  const next = month === 12 ? { month: 1, year: year + 1 } : { month: month + 1, year };
  const arrow =
    "flex h-11 w-11 items-center justify-center rounded-full bg-[#eaf1ff] text-[#1750b8] hover:bg-[#dbe8ff]";
  const termQuery = academicTermId
    ? `&academicTermId=${encodeURIComponent(academicTermId)}`
    : "";
  return (
    <nav
      aria-label="เปลี่ยนเดือน"
      className="card flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-1.5"
    >
      {canGoPrevious ? <Link
        href={`${basePath}?month=${prev.month}&year=${prev.year}${termQuery}`}
        aria-label="เดือนก่อนหน้า"
        className={arrow}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6" /></svg>
      </Link> : <span aria-disabled="true" className={`${arrow} cursor-not-allowed opacity-40`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6" /></svg>
      </span>}
      <span className="min-w-[110px] text-center text-[15px] font-semibold">
        {monthLong.format(new Date(year, month - 1, 1))}
      </span>
      {canGoNext ? <Link
        href={`${basePath}?month=${next.month}&year=${next.year}${termQuery}`}
        aria-label="เดือนถัดไป"
        className={arrow}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 6l6 6-6 6" /></svg>
      </Link> : <span aria-disabled="true" className={`${arrow} cursor-not-allowed opacity-40`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 6l6 6-6 6" /></svg>
      </span>}
    </nav>
  );
}

function StatCard({
  icon,
  chipBg,
  iconColor,
  label,
  value,
}: {
  icon: React.ReactNode;
  chipBg: string;
  iconColor: string;
  label: string;
  value: string;
}) {
  return (
    <div className="card flex items-center gap-3.5 p-5">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl"
        style={{ background: chipBg, color: iconColor }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="muted block text-[13px]">{label}</span>
        <span className="block text-[20px] font-bold leading-snug break-words tabular-nums sm:text-[22px]">{value}</span>
      </span>
    </div>
  );
}

export default async function StudentHistoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireStudentPage();
  const params = await searchParams;
  const terms = await getAcademicTerms();
  const requestedTerm = first(params.academicTermId)?.trim();
  const academicTermId = defaultAcademicTermId(terms, requestedTerm);
  const query = new URLSearchParams({
    ...(first(params.page) ? { page: first(params.page)! } : {}),
    ...(first(params.pageSize) ? { pageSize: first(params.pageSize)! } : {}),
  });
  const { page, pageSize, skip } = pagination(query);
  const requestedMonth = monthYear(
    new URLSearchParams({
      ...(first(params.month) ? { month: first(params.month)! } : {}),
      ...(first(params.year) ? { year: first(params.year)! } : {}),
    }),
  );
  const selectedTerm = terms.find((term) => term.id === academicTermId);
  const { month, year } = clampMonthToTerm(requestedMonth.month, requestedMonth.year, selectedTerm);

  const filter = {
    userId: session.id,
    ...(academicTermId ? { academicTermId } : {}),
    workDate: monthRange(year, month),
  };
  const [history, summary] = await Promise.all([
    listMyAttendance(session.id, filter, skip, pageSize),
    listMyAttendance(session.id, filter, 0, 500),
  ]);
  const totalPages = Math.max(1, Math.ceil(history.total / pageSize));
  const todayKey = bangkokDateKey();

  const totalMinutes = summary.items.reduce((sum, r) => sum + (r.workMinutes ?? 0), 0);
  const completeCount = summary.items.filter((r) => r.checkOutAt).length;

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-bold leading-snug sm:text-[28px]">ประวัติลงเวลา</h1>
          <p className="mt-0.5 text-[15px] muted">
            ประวัติการลงเวลาเข้า–ออกงานรายเดือน
          </p>
        </div>
        <MonthNavigator
          basePath="/student/attendance"
          month={month}
          year={year}
          academicTermId={academicTermId}
          canGoPrevious={canShiftMonthWithinTerm(month, year, -1, selectedTerm)}
          canGoNext={canShiftMonthWithinTerm(month, year, 1, selectedTerm)}
        />
      </header>

      {terms.length > 0 ? (
        <AutoSubmitFilterForm method="get" className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="year" value={year} />
          <label htmlFor="attendance-term" className="text-sm font-medium">
            ภาคเรียน
          </label>
          <select
            id="attendance-term"
            name="academicTermId"
            defaultValue={academicTermId}
            className="input min-h-[44px] w-auto"
          >
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                ภาค {term.semester}/{term.academicYear}
              </option>
            ))}
          </select>
        </AutoSubmitFilterForm>
      ) : null}

      <section aria-label="สรุปเดือนนี้" className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>}
          chipBg="#eaf1ff"
          iconColor="#1750b8"
          label="ชั่วโมงรวมเดือนนี้"
          value={formatMinutes(totalMinutes)}
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>}
          chipBg="#dcfce7"
          iconColor="#14532d"
          label="วันที่ทำงาน"
          value={`${history.total} วัน`}
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
          chipBg="#fef3c7"
          iconColor="#78350f"
          label="บันทึกครบ"
          value={`${completeCount} รายการ`}
        />
      </section>

      <Card label="รายการลงเวลารายเดือน" className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-4">
          <h2 className="m-0 text-[17px] font-semibold">
            รายการเดือน {month}/{year}
          </h2>
          <span className="text-sm muted">{history.total} รายการ</span>
        </div>

        {history.items.length === 0 ? (
          <p className="muted px-6 pb-6 text-sm">เดือนนี้ยังไม่มีประวัติการลงเวลา</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0 px-4 pb-2 sm:px-6">
            {history.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#e3e9f2] bg-white p-4 min-[480px]:flex-row min-[480px]:items-center"
              >
                <span
                  aria-hidden="true"
                  className="flex h-[68px] w-[62px] flex-none flex-col items-center justify-center rounded-2xl bg-[#eaf1ff]"
                >
                  <span className="text-[24px] font-bold leading-none text-[#0f1f3a]">
                    {dayNum.format(item.workDate)}
                  </span>
                  <span className="muted mt-1 text-xs">{monthShort.format(item.workDate)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">
                    {weekdayLong.format(item.workDate)} {formatDate(item.workDate)}
                  </span>
                  <span className="muted mt-1 block text-sm tabular-nums">
                    {formatTime(item.checkInAt)}
                    <span aria-hidden="true"> → </span>
                    <span className="sr-only">ถึง</span>
                    {formatTime(item.checkOutAt)}
                  </span>
                  {(() => {
                    const spent = summarizeDailyMoney(item.money);
                    if (!spent.complete) return null;
                    const total = formatSpent(spent.totalSpent);
                    const cash = formatSpent(spent.CASH.spent);
                    const truemoney = formatSpent(spent.TRUEMONEY.spent);
                    return (
                      <span
                        className="mt-1 block text-sm font-semibold tabular-nums"
                        style={{ color: total.isGain ? "#16a34a" : "#1750b8" }}
                      >
                        {total.isGain ? total.text : `ใช้ไป ${total.text}`}
                        {!total.isGain && (
                          <span className="muted font-normal">
                            {" "}(สด {cash.text} • ทรู {truemoney.text})
                          </span>
                        )}
                      </span>
                    );
                  })()}
                </span>
                <span className="flex flex-none flex-wrap items-center gap-2.5">
                  <span className="min-[480px]:hidden">
                    <span className="muted block text-xs">เวลาทำงาน</span>
                    <span className="block text-[15px] font-bold tabular-nums">
                      {formatMinutes(item.workMinutes)}
                    </span>
                  </span>
                  <span className="hidden text-right min-[480px]:block">
                    <span className="muted block text-xs">เวลาทำงาน</span>
                    <span className="block text-[15px] font-bold tabular-nums">
                      {formatMinutes(item.workMinutes)}
                    </span>
                  </span>
                  {item.checkOutAt ? (
                    <Badge tone="green">ครบ</Badge>
                  ) : bangkokDateKey(item.workDate) === todayKey ? (
                    <Badge tone="blue">กำลังทำงาน</Badge>
                  ) : (
                    <Badge tone="yellow">ไม่ได้เช็กเอาท์</Badge>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        <Pager
          pathname="/student/attendance"
          params={{
            month: String(month),
            year: String(year),
            ...(academicTermId ? { academicTermId } : {}),
          }}
          page={page}
          totalPages={totalPages}
          numbered
          summary={`ทั้งหมด ${history.total} รายการ`}
        />
      </Card>
    </div>
  );
}
