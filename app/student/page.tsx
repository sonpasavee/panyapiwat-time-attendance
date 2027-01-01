import Link from "next/link";
import { cookies } from "next/headers";

import { requireStudentPage } from "@/lib/page-auth";
import {
  bangkokDateKey,
  formatDate,
  formatMinutes,
  formatThaiHeader,
  formatTime,
} from "@/lib/format";
import { monthRange } from "@/lib/time";
import { monthYear } from "@/validators/api";
import { getUserProfile, getAcademicTerms } from "@/services/user.service";
import { canShiftMonthWithinTerm, clampMonthToTerm, defaultAcademicTermId } from "@/services/academic-term.logic";
import {
  getTodayAttendance,
  listMyAttendance,
} from "@/services/attendance.service";
import { getMyMonthlySummary } from "@/services/monthly-report.service";
import { getMyMoneyReport } from "@/services/money-tracker.service";
import { listMyLeaves } from "@/services/leave.service";

import DashboardActivity from "./dashboard-activity";
import StudentTermPicker from "./student-term-picker";
import "./dashboard.css";

function first(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function leaveRangeText(start: Date, end: Date) {
  const startText = formatDate(start).replace(" พ.ศ. ", " ").replace(", ", " ");
  if (bangkokDateKey(start) === bangkokDateKey(end)) return startText;
  const startDay = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
  }).format(start);
  return `${startDay} – ${formatDate(end)}`;
}

function monthHref(month: number, year: number, termId: string) {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return `/student?month=${date.getUTCMonth() + 1}&year=${date.getUTCFullYear()}&termId=${encodeURIComponent(termId)}`;
}

export default async function StudentDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    termId?: string | string[];
    month?: string | string[];
    year?: string | string[];
  }>;
}) {
  const session = await requireStudentPage();
  const params = await searchParams;
  const requestedTerm =
    first(params.termId) ??
    (await cookies()).get("studentAcademicTermId")?.value;
  const terms = await getAcademicTerms();
  const academicTermId = defaultAcademicTermId(terms, requestedTerm);
  const requestedMonth = monthYear(
    new URLSearchParams({
      ...(first(params.month) ? { month: first(params.month)! } : {}),
      ...(first(params.year) ? { year: first(params.year)! } : {}),
    }),
  );
  const selectedTerm = terms.find((term) => term.id === academicTermId);
  const { month, year } = clampMonthToTerm(requestedMonth.month, requestedMonth.year, selectedTerm);
  const now = new Date();
  const todayKey = bangkokDateKey(now);

  const [profile, today, summary, money, allLeaves, history, monthRows] =
    await Promise.all([
      getUserProfile(session.id, academicTermId),
      getTodayAttendance(session.id),
      getMyMonthlySummary(session.id, month, year, academicTermId),
      getMyMoneyReport(session.id, month, year, academicTermId),
      // One leave query supplies both the dashboard activity and calendar.
      // Keep a bounded result because the calendar only needs the selected term.
      listMyLeaves(session.id, 0, 100, academicTermId),
      listMyAttendance(session.id, { userId: session.id, academicTermId }, 0, 10),
      listMyAttendance(
        session.id,
        { userId: session.id, academicTermId, workDate: monthRange(year, month) },
        0,
        200,
      ),
    ]);

  const checkedIn = Boolean(today);
  const checkedOut = Boolean(today?.checkOutAt);
  const activeWorkDate = today?.workDate ?? new Date(`${todayKey}T00:00:00.000Z`);
  const leaveForActiveDate = allLeaves.items.find(
    (leave) => leave.startDate <= activeWorkDate && leave.endDate >= activeWorkDate,
  );
  const recentLeaves = allLeaves.items.slice(0, 4);
  const rowByDate = new Map(
    monthRows.items.map((row) => [bangkokDateKey(row.workDate), row]),
  );
  const hasLeave = (key: string) =>
    allLeaves.items.some((leave) =>
      bangkokDateKey(leave.startDate) <= key &&
      key <= bangkokDateKey(leave.endDate),
    );

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const leadingDays = firstDay.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weekCount = Math.max(5, Math.ceil((leadingDays + daysInMonth) / 7));
  const calendarStart = new Date(Date.UTC(year, month - 1, 1 - leadingDays));
  const calendarDays = Array.from({ length: weekCount * 7 }, (_, index) => {
    const date = new Date(calendarStart);
    date.setUTCDate(calendarStart.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      date,
      key,
      inMonth: date.getUTCMonth() === month - 1,
      row: rowByDate.get(key),
      isToday: key === todayKey,
      leave: hasLeave(key),
    };
  });
  const monthTitle = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  const weekdayLabels = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
  const incompleteDays = monthRows.items.filter((row) => !row.checkOutAt).length;
  const leaveTotal = allLeaves.total;

  return (
    <main className="student-dashboard">
      <header className="student-dashboard-header">
        <div className="student-dashboard-title">
          <Link href="/student" aria-label="หน้าหลัก" className="student-home-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m3.5 10 8.5-7 8.5 7" />
              <path d="M5.5 9v11h13V9M9.5 20v-6h5v6" />
            </svg>
          </Link>
          <div>
            <h1>แดชบอร์ด</h1>
            <p>สวัสดี {profile.firstName} {profile.lastName} · {formatThaiHeader()}</p>
          </div>
        </div>
        <div className="student-dashboard-actions">
          {terms.length ? (
            <StudentTermPicker
              terms={terms.map((term) => ({
                id: term.id,
                label: `ภาค ${term.semester}/${term.academicYear}`,
              }))}
              selectedTermId={academicTermId}
              month={month}
              year={year}
            />
          ) : null}
          {leaveForActiveDate ? (
            <span className="student-checkin-button disabled">วันนี้มีรายการลา</span>
          ) : (
            <Link href="/student/check-in" className="student-checkin-button">
              {checkedIn && !checkedOut ? "เช็กเอาท์" : checkedOut ? "วันนี้ครบแล้ว" : "เช็กอิน"}
            </Link>
          )}
        </div>
      </header>

      <section className="student-summary" aria-label="สรุปประจำเดือน">
        <article className="student-metric">
          <div><span>ชั่วโมงรวมเดือนนี้</span><small>จาก {summary.attendanceDays} วันทำงาน</small></div>
          <strong className="blue">{summary.hours}:{String(summary.minutes).padStart(2, "0")}</strong>
        </article>
        <article className="student-metric">
          <div><span>วันทำงาน</span><small>เช็กครบ {summary.completeDays} วัน</small></div>
          <strong className="green">{summary.attendanceDays}</strong>
        </article>
        <article className="student-metric">
          <div><span>ไม่ได้เช็กเอาท์</span><small>{incompleteDays} วันในเดือนนี้</small></div>
          <strong className="amber">{incompleteDays}</strong>
        </article>
        <article className="student-metric">
          <div><span>เงินสดคงเหลือ</span><small>เข้า ฿{money.totals.CASH.in} · ออก ฿{money.totals.CASH.out}</small></div>
          <strong>฿{money.totals.CASH.net}</strong>
        </article>
        <article className="student-metric">
          <div><span>TrueMoney คงเหลือ</span><small>เข้า ฿{money.totals.TRUEMONEY.in} · ออก ฿{money.totals.TRUEMONEY.out}</small></div>
          <strong>฿{money.totals.TRUEMONEY.net}</strong>
        </article>
        <article className="student-metric">
          <div><span>การลา</span><small>{leaveTotal ? "ประวัติการลาในภาคเรียน" : "ยังไม่มีประวัติการลา"}</small></div>
          <strong>{leaveTotal}</strong>
        </article>
      </section>

      <div className="student-dashboard-content">
        <section className="student-calendar card" aria-label={`ปฏิทิน ${monthTitle}`}>
          <div className="student-calendar-header">
            <div className="student-month-arrows">
              {canShiftMonthWithinTerm(month, year, -1, selectedTerm)
                ? <Link href={monthHref(month - 1, year, academicTermId)} aria-label="เดือนก่อนหน้า">‹</Link>
                : <span aria-disabled="true" className="student-month-arrow-disabled">‹</span>}
              {canShiftMonthWithinTerm(month, year, 1, selectedTerm)
                ? <Link href={monthHref(month + 1, year, academicTermId)} aria-label="เดือนถัดไป">›</Link>
                : <span aria-disabled="true" className="student-month-arrow-disabled">›</span>}
            </div>
            <h2>{monthTitle}</h2>
            <div className="student-calendar-legend" aria-label="คำอธิบายสถานะ">
              <span><i className="complete" />ครบ</span>
              <span><i className="incomplete" />ไม่ได้เช็กเอาท์</span>
              <span><i className="leave" />ลา</span>
            </div>
          </div>
          <div className="student-calendar-grid">
            {weekdayLabels.map((label) => <div key={label} className="student-weekday">{label}</div>)}
            {calendarDays.map(({ date, key, inMonth, row, isToday, leave }) => {
              let detail: string | null = null;
              let status = "";
              if (leave) {
                detail = "ลา";
                status = "leave";
              } else if (row?.checkOutAt) {
                detail = `${formatTime(row.checkInAt)}–${formatTime(row.checkOutAt)}`;
                status = "complete";
              } else if (row) {
                detail = isToday ? "กำลังทำงาน" : "ไม่ได้เช็กเอาท์";
                status = isToday ? "working" : "incomplete";
              }
              return (
                <div key={key} className={`student-calendar-day ${inMonth ? "" : "outside"} ${isToday ? "today" : ""}`}>
                  <span className="student-day-number">{date.getUTCDate()}</span>
                  {detail ? <small className={`student-day-status ${status}`}>{detail}</small> : null}
                </div>
              );
            })}
          </div>
        </section>

        <DashboardActivity
          attendance={history.items.slice(0, 5).map((item) => ({
            id: item.id,
            date: formatDate(item.workDate),
            detail: item.checkOutAt
              ? `${formatTime(item.checkInAt)}–${formatTime(item.checkOutAt)} · ${formatMinutes(item.workMinutes)}`
              : `เข้า ${formatTime(item.checkInAt)} · ไม่ได้เช็กเอาท์`,
            status: item.checkOutAt
              ? "ครบ" as const
              : bangkokDateKey(item.workDate) === todayKey
                ? "กำลังทำงาน" as const
                : "ไม่ได้เช็กเอาท์" as const,
          }))}
          leaves={recentLeaves.map((leave) => ({
            id: leave.id,
            title: leave.type === "SICK" ? "ลาป่วย" : leave.type === "PERSONAL" ? "ลากิจ" : "วันหยุด",
            date: leaveRangeText(leave.startDate, leave.endDate),
            status: "บันทึกแล้ว",
          }))}
        />
      </div>
    </main>
  );
}
