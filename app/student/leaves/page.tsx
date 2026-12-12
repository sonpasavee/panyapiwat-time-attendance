import { requireStudentPage } from "@/lib/page-auth";
import { bangkokDateKey } from "@/lib/format";
import { listMyLeaves } from "@/services/leave.service";
import { getAcademicTerms } from "@/services/user.service";
import { defaultAcademicTermId } from "@/services/academic-term.logic";

import HolidayManager from "./holiday-manager";
import LeaveManager from "./leave-manager";
import { diffDaysInclusive, shortDate } from "./leave-dates";
import AutoSubmitFilterForm from "../../components/auto-submit-filter-form";
import "./leaves.css";

export const instant = false;

type SearchParams = {
  tab?: string | string[];
  academicTermId?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const bangkokYear = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
});

export default async function StudentLeavesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireStudentPage();
  const params = await searchParams;
  const tab = first(params.tab) === "leave" ? "leave" : "holiday";
  const terms = await getAcademicTerms();
  const requestedTerm = first(params.academicTermId)?.trim();
  const academicTermId = defaultAcademicTermId(terms, requestedTerm);
  const selectedTerm = terms.find((term) => term.id === academicTermId);
  const termDateRangeMissing = Boolean(
    selectedTerm && (!selectedTerm.startDate || !selectedTerm.endDate),
  );

  const today = bangkokDateKey();
  const year = Number(bangkokYear.format(new Date()));

  const { items } = await listMyLeaves(session.id, 0, 500, academicTermId);
  const leaveDaysInTerm = (start: string, end: string) => {
    if (!selectedTerm) return diffDaysInclusive(start, end);
    if (!selectedTerm.startDate || !selectedTerm.endDate) return 0;
    const termStart = selectedTerm.startDate.toISOString().slice(0, 10);
    const termEnd = selectedTerm.endDate.toISOString().slice(0, 10);
    const clippedStart = start > termStart ? start : termStart;
    const clippedEnd = end < termEnd ? end : termEnd;
    return clippedStart <= clippedEnd
      ? diffDaysInclusive(clippedStart, clippedEnd)
      : 0;
  };

  const holidays = items
    .filter((l) => l.type === "HOLIDAY")
    .map((l) => ({
      id: l.id,
      start: l.startDate.toISOString().slice(0, 10),
      end: l.endDate.toISOString().slice(0, 10),
    }))
    .sort((a, b) => (a.start < b.start ? -1 : 1));

  const holidayDays = holidays.reduce(
    (sum, h) => sum + leaveDaysInTerm(h.start, h.end),
    0,
  );
  const upcoming = holidays.find((h) => h.end >= today);
  const nextLabel = upcoming
    ? shortDate(upcoming.start > today ? upcoming.start : today, true)
    : null;

  const records = items
    .filter((l) => l.type === "SICK" || l.type === "PERSONAL")
    .map((l) => ({
      id: l.id,
      type: l.type as "SICK" | "PERSONAL",
      start: l.startDate.toISOString().slice(0, 10),
      end: l.endDate.toISOString().slice(0, 10),
      reason: l.reason,
    }))
    .sort((a, b) => (a.start > b.start ? -1 : 1));

  const statOf = (type: "SICK" | "PERSONAL") => {
    const rows = records.filter(
      (r) =>
        r.type === type &&
        (selectedTerm || Number(r.start.slice(0, 4)) === year),
    );
    return {
      count: rows.length,
      days: rows.reduce((sum, r) => sum + leaveDaysInTerm(r.start, r.end), 0),
    };
  };

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col gap-5">
      {terms.length > 0 ? (
        <AutoSubmitFilterForm method="get" className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="tab" value={tab} />
          <label htmlFor="student-leave-term" className="text-sm font-medium">
            ภาคเรียน
          </label>
          <select
            id="student-leave-term"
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
      {termDateRangeMissing ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          ยังไม่ได้กำหนดช่วงวันที่ของเทอมนี้ รายการลาและยอดวันลาจึงยังไม่แสดง
        </p>
      ) : null}
      <nav aria-label="เลือกหมวด" className="leaves-tabs w-fit">
        <a
          href={`/student/leaves?tab=holiday${academicTermId ? `&academicTermId=${encodeURIComponent(academicTermId)}` : ""}`}
          aria-current={tab === "holiday" ? "page" : undefined}
        >
          วันหยุด
        </a>
        <a
          href={`/student/leaves?tab=leave${academicTermId ? `&academicTermId=${encodeURIComponent(academicTermId)}` : ""}`}
          aria-current={tab === "leave" ? "page" : undefined}
        >
          การลา
        </a>
      </nav>

      {tab === "holiday" ? (
        <HolidayManager
          holidays={holidays}
          todayISO={today}
          totalDays={holidayDays}
          nextLabel={nextLabel}
        />
      ) : (
        <LeaveManager
          leaves={records}
          stats={{ sick: statOf("SICK"), personal: statOf("PERSONAL") }}
          todayISO={today}
        />
      )}
    </div>
  );
}
