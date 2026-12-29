import Link from "next/link";

import { requireAdminPage } from "@/lib/page-auth";
import {
  bangkokDateKey,
  formatThaiHeader,
  formatTime,
} from "@/lib/format";
import { getAcademicTerms, listShopCodes, listClassGroupFilters } from "@/services/user.service";
import {
  buildAdminAttendanceFilter,
  getAdminCheckOutMoodStats,
  listAdminAttendance,
} from "@/services/attendance.service";
import {
  buildAdminMoneyFilter,
  sumAdminMoneyEntries,
} from "@/services/money-tracker.service";
import { getMonthlyReportOverview, type MonthlyRow } from "@/services/admin-report.service";
import { amountToCents } from "@/services/money-tracker.logic";
import { defaultAcademicTermId } from "@/services/academic-term.logic";
import { CHECK_OUT_MOOD_OPTIONS } from "@/lib/check-out-mood";

import ExportCsvButton from "../components/export-csv-button";
import ShopSelect from "./shop-select";
import "./admin-overview.css";

type SearchParams = {
  shopCode?: string | string[];
  status?: string | string[];
  academicTermId?: string | string[];
  gradeLevel?: string | string[];
  section?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const TONES = ["blue", "green", "yellow", "pink", "lavender"] as const;

function toneOf(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash + id.charCodeAt(i)) % 997;
  return TONES[hash % TONES.length];
}

const monthDateFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const termMonthFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  month: "short",
  year: "2-digit",
});

function dateLabel(key: string) {
  return monthDateFmt.format(new Date(`${key}T00:00:00.000Z`));
}

function termMonths(startKey?: string, endKey?: string) {
  if (!startKey || !endKey || startKey > endKey) return [];
  const cursor = new Date(`${startKey.slice(0, 7)}-01T00:00:00.000Z`);
  const last = new Date(`${endKey.slice(0, 7)}-01T00:00:00.000Z`);
  const months: Array<{ month: number; year: number; key: string; label: string }> = [];
  while (cursor <= last) {
    const month = cursor.getUTCMonth() + 1;
    const year = cursor.getUTCFullYear();
    months.push({ month, year, key: `${year}-${String(month).padStart(2, "0")}`, label: termMonthFmt.format(cursor) });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const terms = await getAcademicTerms();
  const requestedTerm = first(params.academicTermId)?.trim();
  const academicTermId = defaultAcademicTermId(terms, requestedTerm);
  const selectedTerm = terms.find((term) => term.id === academicTermId);
  const shopCode = first(params.shopCode)?.trim() || "";
  const gradeRaw = first(params.gradeLevel)?.trim();
  const gradeLevel = gradeRaw && /^\d+$/.test(gradeRaw) ? Number(gradeRaw) : undefined;
  const section = first(params.section)?.trim() || "";
  const status = first(params.status)?.trim() || "all";

  const termStartKey = selectedTerm?.startDate?.toISOString().slice(0, 10);
  const termEndKey = selectedTerm?.endDate?.toISOString().slice(0, 10);
  const months = termMonths(termStartKey, termEndKey);
  const termRange = termStartKey && termEndKey
    ? {
        gte: new Date(termStartKey + "T00:00:00.000Z"),
        lt: new Date(new Date(termEndKey + "T00:00:00.000Z").getTime() + 86_400_000),
      }
    : undefined;
  const reportFilter = academicTermId
    ? { academicTermId, includeInactive: true, shopCode: shopCode || undefined, gradeLevel, section: section || undefined }
    : null;
  const moodWhere = await buildAdminAttendanceFilter({
    ...(termRange ? { monthRange: termRange } : {}),
    shopCode,
    gradeLevel,
    section,
    academicTermId,
  });

  const [monthlyReports, termMoneyTotals, latestAttendance, shops, classGroupOptions, moodStats] = await Promise.all([
    reportFilter
      ? Promise.all(months.map(({ month, year }) => getMonthlyReportOverview(month, year, reportFilter)))
      : Promise.resolve([]),
    Promise.all(months.map(async ({ month, year }) => sumAdminMoneyEntries(
      await buildAdminMoneyFilter(month, year, {
        academicTermId,
        shopCode: shopCode || undefined,
        gradeLevel,
        section: section || undefined,
      }),
    ))).then((rows) => rows.flat()),
    listAdminAttendance(
      await buildAdminAttendanceFilter({
        ...(termRange ? { monthRange: termRange } : {}),
        shopCode,
        gradeLevel,
        section,
        academicTermId,
      }),
      0,
      5,
      "desc",
      academicTermId,
    ),
    listShopCodes(academicTermId),
    listClassGroupFilters(academicTermId),
    getAdminCheckOutMoodStats(moodWhere),
  ]);
  const shopOptions = shops.map((row) => row);

  const studentSummaries = new Map<string, MonthlyRow>();
  for (const report of monthlyReports) {
    for (const row of report.rows) {
      const previous = studentSummaries.get(row.user.id);
      if (previous) {
        previous.attendanceDays += row.attendanceDays;
        previous.completeDays += row.completeDays;
        previous.leaveDays += row.leaveDays;
        previous.totalMinutes += row.totalMinutes;
      } else {
        studentSummaries.set(row.user.id, { ...row });
      }
    }
  }
  const termStudents = [...studentSummaries.values()];
  const studentsWithAttendance = termStudents.filter((student) => student.attendanceDays > 0);
  const studentsWithoutAttendance = termStudents.filter((student) => student.attendanceDays === 0);
  const totalAttendanceDays = termStudents.reduce((sum, student) => sum + student.attendanceDays, 0);
  const totalCompleteDays = termStudents.reduce((sum, student) => sum + student.completeDays, 0);
  const totalLeaveDays = termStudents.reduce((sum, student) => sum + student.leaveDays, 0);
  const totalMinutes = termStudents.reduce((sum, student) => sum + student.totalMinutes, 0);
  const totalHours = (totalMinutes / 60).toLocaleString("th-TH", { maximumFractionDigits: 1 });
  const attendanceRate = termStudents.length
    ? `${((studentsWithAttendance.length / termStudents.length) * 100).toFixed(1)}%`
    : "0.0%";
  const monthlyAttendanceCounts = months.map((month, index) => ({
    ...month,
    attendanceDays: monthlyReports[index]?.rows.reduce((sum, row) => sum + row.attendanceDays, 0) ?? 0,
  }));

  let inCents = 0;
  let outCents = 0;
  for (const entry of termMoneyTotals) {
    const cents = amountToCents(String(entry.amount));
    if (entry.direction === "IN") inCents += cents;
    else outCents += cents;
  }
  const spentCents = inCents - outCents;
  const spentPct = inCents === 0 ? 0 : Math.max(0, Math.round((spentCents / inCents) * 100));
  const currency = (cents: number) => `฿${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const formatHours = (minutes: number) => `${Math.floor(minutes / 60).toLocaleString("th-TH")} ชม. ${minutes % 60} น.`;
  const maxMonthlyAttendanceDays = Math.max(...monthlyAttendanceCounts.map((month) => month.attendanceDays), 1);
  const visibleStudentsWithoutAttendance = status === "not"
    ? studentsWithoutAttendance
    : studentsWithoutAttendance.slice(0, 6);
  const termLabel = selectedTerm
    ? `ภาค ${selectedTerm.semester}/${selectedTerm.academicYear}`
    : "ทุกเทอม";
  const termRangeLabel = selectedTerm?.startDate && selectedTerm.endDate
    ? `${dateLabel(termStartKey!)} – ${dateLabel(termEndKey!)}`
    : "ยังไม่ได้กำหนดช่วงวันที่เทอม";
  const periodSubtitle = termStartKey && termEndKey
    ? `สรุปข้อมูลตลอดช่วงเทอม · ${termRangeLabel}`
    : "ไม่สามารถสรุปข้อมูลได้ เนื่องจากยังไม่ได้กำหนดช่วงวันที่เทอม";
  const latestAttendanceRecords = latestAttendance.items;
  const hasTermRange = Boolean(termRange);
  const financeHref = `/admin/finance?${new URLSearchParams({
    ...(academicTermId ? { academicTermId } : {}),
    ...(shopCode ? { shopCode } : {}),
    ...(gradeLevel ? { gradeLevel: String(gradeLevel) } : {}),
    ...(section ? { section } : {}),
  })}`;
  const attendanceHref = `/admin/attendance?${new URLSearchParams({
    ...(academicTermId ? { academicTermId } : {}),
    ...(shopCode ? { shopCode } : {}),
  })}`;

  return (
    <main className="ov-dashboard">
      <header className="ov-head">
        <div>
          <h1>แดชบอร์ดผู้ดูแล</h1>
          <p className="ov-term-context"><strong>{termLabel}</strong><span>{periodSubtitle}</span><i />ข้อมูล ณ {formatThaiHeader()}</p>
        </div>
        <div className="ov-head-actions">
          <ShopSelect value={shopCode} options={shopOptions} termId={academicTermId ?? ""} terms={terms} baseParams={{ ...(academicTermId ? { academicTermId } : {}) }} gradeLevel={gradeLevel ? String(gradeLevel) : ""} section={section} classGroupOptions={classGroupOptions} showClassFilters={false} />
          <ExportCsvButton
            exportKind="overview"
            termOptions={terms}
            academicTermId={academicTermId ?? ""}
            title="ส่งออกภาพรวม"
            filenamePrefix="ภาพรวม"
            filters={{ shopCode, ...(gradeLevel ? { gradeLevel: String(gradeLevel) } : {}), section }}
            filename={`overview-${academicTermId ?? "all-terms"}.csv`}
            headers={["นักศึกษา", "วันฝึก", "วันเช็กเอาต์", "ชั่วโมงที่บันทึก", "วันลา"]}
            rows={termStudents.map((student) => [
              `${student.user.firstName} ${student.user.lastName}`,
              String(student.attendanceDays),
              String(student.completeDays),
              formatHours(student.totalMinutes),
              String(student.leaveDays),
            ])}
          />
        </div>
      </header>

      <section className="ov-stat-grid" aria-label={`สรุปข้อมูลตลอด ${termLabel}`}>
        <article className="card ov-stat" data-tone="slate"><span className="ov-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /></svg></span><div><span>นักศึกษาในเทอม</span><strong>{hasTermRange ? termStudents.length : "—"}</strong><small>ตามตัวกรองที่เลือก</small></div></article>
        <article className="card ov-stat" data-tone="green"><span className="ov-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></svg></span><div><span>มีประวัติเข้าฝึก</span><strong>{hasTermRange ? studentsWithAttendance.length : "—"}</strong><small>{hasTermRange ? `${attendanceRate} ของนักศึกษา` : "กำหนดช่วงเทอมก่อน"}</small></div></article>
        <article className="card ov-stat" data-tone="blue"><span className="ov-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg></span><div><span>วันฝึกทั้งหมด</span><strong>{hasTermRange ? totalAttendanceDays.toLocaleString("th-TH") : "—"}</strong><small>รายการลงเวลาในเทอม</small></div></article>
        <article className="card ov-stat" data-tone="purple"><span className="ov-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg></span><div><span>ชั่วโมงฝึกสะสม</span><strong>{hasTermRange ? totalHours : "—"}</strong><small>ชั่วโมง · เช็กเอาต์แล้ว</small></div></article>
        <article className="card ov-stat" data-tone="orange"><span className="ov-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v18M5 8h14M7 8l-4 8h8L7 8Zm10 0-4 8h8l-4-8Z" /></svg></span><div><span>วันลา / วันหยุด</span><strong>{hasTermRange ? totalLeaveDays.toLocaleString("th-TH") : "—"}</strong><small>นับวันลาไม่ซ้ำในเทอม</small></div></article>
      </section>

      <section className="card ov-mood-summary" aria-label={`ภาพรวมอารมณ์หลังทำงานตลอด ${termLabel}`}>
        <div className="ov-section-title">
          <div><h2>อารมณ์หลังทำงาน</h2><p>{termRangeLabel} · เจ้าหน้าที่ศูนย์การเรียนเป็นผู้เห็นคำตอบ</p></div>
          <span>ตอบแล้ว {moodStats.answered.toLocaleString("th-TH")} รายการ</span>
        </div>
        <div className="ov-mood-grid">
          {CHECK_OUT_MOOD_OPTIONS.map((mood) => {
            const count = mood.value === "GOOD"
              ? moodStats.good
              : mood.value === "NEUTRAL"
                ? moodStats.neutral
                : moodStats.notGood;
            const tone = mood.value === "GOOD" ? "good" : mood.value === "NEUTRAL" ? "neutral" : "not-good";
            return <div className={`ov-mood-item ${tone}`} key={mood.value}>
              <span aria-hidden="true">{mood.emoji}</span>
              <strong>{mood.label}</strong>
              <b>{count.toLocaleString("th-TH")}</b>
            </div>;
          })}
          <p className="ov-mood-missing">ไม่มีข้อมูลอารมณ์: {moodStats.noMood.toLocaleString("th-TH")} รายการ (เช่น รายการก่อนเริ่มเก็บข้อมูล)</p>
        </div>
      </section>

      <div className="ov-main-grid">
        <section className="card ov-analytics" aria-label="ภาพรวมการเข้าฝึกในเทอมที่เลือก">
          <div className="ov-section-title"><div><h2>ภาพรวมการเข้าฝึกในเทอมนี้</h2><p>{termRangeLabel}</p></div><span>{hasTermRange ? `${attendanceRate} มีประวัติเข้าฝึก` : "ยังไม่มีช่วงเทอม"}</span></div>
          {hasTermRange ? <>
            <div className="ov-status-bar" role="img" aria-label={`มีประวัติเข้าฝึก ${studentsWithAttendance.length} คน และยังไม่มีรายการลงเวลา ${studentsWithoutAttendance.length} คน`}>
              <span className="working" style={{ width: `${termStudents.length ? studentsWithAttendance.length / termStudents.length * 100 : 0}%` }} />
              <span className="absent" style={{ width: `${termStudents.length ? studentsWithoutAttendance.length / termStudents.length * 100 : 0}%` }} />
            </div>
            <div className="ov-status-legend">
              <span><i className="working" />มีประวัติเข้าฝึก <b>{studentsWithAttendance.length}</b></span>
              <span><i className="absent" />ยังไม่มีรายการลงเวลา <b>{studentsWithoutAttendance.length}</b></span>
              <span className="ov-term-total">เช็กเอาต์แล้ว {totalCompleteDays.toLocaleString("th-TH")} วัน</span>
            </div>
            <div className="ov-chart-heading"><h3>วันฝึกแยกรายเดือน</h3><span>จำนวนรายการลงเวลา</span></div>
            {monthlyAttendanceCounts.length ? <div className="ov-chart" role="img" aria-label={`จำนวนวันฝึกแยกรายเดือนตลอด ${termLabel}`}>
              <div className="ov-chart-y"><span>{maxMonthlyAttendanceDays.toLocaleString("th-TH")}</span><span>{Math.round(maxMonthlyAttendanceDays / 2).toLocaleString("th-TH")}</span><span>0</span></div>
              <div className="ov-chart-bars" style={{ gridTemplateColumns: `repeat(${monthlyAttendanceCounts.length}, minmax(0, 1fr))` }}>
                {monthlyAttendanceCounts.map((month) => <div className="ov-chart-column" key={month.key} title={`${month.label}: ${month.attendanceDays.toLocaleString("th-TH")} วัน`}>
                  <span className={month.attendanceDays ? "has-data" : ""} style={{ height: `${Math.max(month.attendanceDays ? 8 : 2, month.attendanceDays / maxMonthlyAttendanceDays * 100)}%` }} />
                  <small>{month.label}</small>
                </div>)}
              </div>
            </div> : <p className="ov-empty">เทอมนี้ยังไม่มีรายการลงเวลา</p>}
          </> : <p className="ov-empty">กรุณากำหนดวันเริ่มและวันสิ้นสุดของเทอมก่อนดูสรุป</p>}
        </section>

        <section className="card ov-finance" aria-label={`สรุปการเงินตลอด ${termLabel}`}>
          <div className="ov-section-title"><h2>การเงินตลอดเทอม</h2><Link href={financeHref}>ดูรายละเอียด →</Link></div>
          <p>ยอดเงินจากรายการลงเวลาในช่วง {termLabel}</p>
          <strong className="ov-finance-total">{hasTermRange ? currency(outCents) : "—"}</strong>
          <div className="ov-finance-row"><span>ยอดนำเข้า</span><strong>{hasTermRange ? currency(inCents) : "—"}</strong></div>
          <div className="ov-finance-row"><span>ยอดคงเหลือ</span><strong>{hasTermRange ? currency(outCents) : "—"}</strong></div>
          <div className="ov-finance-row"><span>ใช้ไป {spentPct}%</span><strong>{hasTermRange ? currency(spentCents) : "—"}</strong></div>
          <div className="ov-money-bar" role="img" aria-label={`ใช้ไป ${spentPct}% ของเงินที่นำเข้า`}><span style={{ width: `${Math.min(100, spentPct)}%` }} /></div>
        </section>
      </div>

      <div className="ov-bottom-grid">
        <section id="no-attendance-list" className="card ov-table-card" aria-label="นักศึกษาที่ยังไม่มีรายการลงเวลาในเทอมนี้">
          <div className="ov-section-title"><h2>นักศึกษาที่ยังไม่มีรายการลงเวลาในเทอมนี้</h2><Link href={`/admin?${new URLSearchParams({ ...(academicTermId ? { academicTermId } : {}), ...(shopCode ? { shopCode } : {}), status: "not" })}#no-attendance-list`}>ดู {studentsWithoutAttendance.length} คน →</Link></div>
          {visibleStudentsWithoutAttendance.length ? <div className="ov-table-scroll"><table className="ov-compact-table">
            <thead><tr><th>ชื่อ–นามสกุล</th><th>รหัสนักศึกษา</th><th>สาขา</th><th>ชั้นปี</th><th>วันฝึก</th></tr></thead>
            <tbody>{visibleStudentsWithoutAttendance.map((student) => <tr key={student.user.id}>
              <td><span className="ov-user"><span className="ov-avatar" data-tone={toneOf(student.user.id)}>{student.user.firstName.charAt(0)}</span>{student.user.firstName} {student.user.lastName}</span></td>
              <td>{student.user.studentId ?? "–"}</td><td>{student.user.shopCode ?? "–"}</td><td>{student.user.yearLevel ?? "–"}</td><td><span className="ov-mini-badge">ยังไม่มีข้อมูล</span></td>
            </tr>)}</tbody>
          </table></div> : <p className="ov-empty">{hasTermRange ? "นักศึกษาทุกคนมีรายการลงเวลาแล้ว" : "กำหนดช่วงเทอมเพื่อแสดงรายชื่อ"}</p>}
        </section>

        <section className="card ov-latest" aria-label="รายการลงเวลาล่าสุดในเทอม">
          <div className="ov-section-title"><h2>รายการลงเวลาล่าสุดในเทอม</h2><Link href={attendanceHref}>ดูทั้งหมด →</Link></div>
          {latestAttendanceRecords.length ? <ul>{latestAttendanceRecords.map((record) => <li key={record.id}>
            <span className="ov-latest-avatar">{record.user.firstName.charAt(0)}</span>
            <span className="ov-latest-copy"><strong>{record.user.firstName} {record.user.lastName}</strong><small>{dateLabel(bangkokDateKey(record.workDate))} · {formatTime(record.checkInAt)} น.</small></span>
            <span className={`ov-mini-badge${record.checkOutAt ? " done" : ""}`}>{record.checkOutAt ? "เช็กเอาต์แล้ว" : "ยังไม่เช็กเอาต์"}</span>
          </li>)}</ul> : <p className="ov-empty">เทอมนี้ยังไม่มีรายการลงเวลา</p>}
        </section>
      </div>
    </main>
  );
}
