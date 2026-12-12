import Link from "next/link";

import { requireAdminPage } from "@/lib/page-auth";
import {
  bangkokDateKey,
  formatThaiHeader,
  formatTime,
} from "@/lib/format";
import { monthYear } from "@/validators/api";
import { getAcademicTerms, listShopCodes, listClassGroupFilters, listUsers } from "@/services/user.service";
import { buildUserFilter } from "@/services/user.service";
import {
  buildAdminAttendanceFilter,
  listAdminAttendance,
} from "@/services/attendance.service";
import { buildAdminLeaveFilter, listAdminLeaves } from "@/services/leave.service";
import {
  buildAdminMoneyFilter,
  sumAdminMoneyEntries,
} from "@/services/money-tracker.service";
import { amountToCents } from "@/services/money-tracker.logic";
import { defaultAcademicTermId } from "@/services/academic-term.logic";

import ExportCsvButton from "../components/export-csv-button";
import ShopSelect from "./shop-select";
import "./admin-overview.css";

export const instant = false;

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

type RowStatus = "done" | "working" | "leave-sick" | "leave-personal" | "leave-holiday" | "not-in";

const LEAVE_PILL: Record<string, { label: string; type: "SICK" | "PERSONAL" | "HOLIDAY" }> = {
  "leave-sick": { label: "ลาป่วย", type: "SICK" },
  "leave-personal": { label: "ลากิจ", type: "PERSONAL" },
  "leave-holiday": { label: "วันหยุด", type: "HOLIDAY" },
};

const TONES = ["blue", "green", "yellow", "pink", "lavender"] as const;

function toneOf(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash + id.charCodeAt(i)) % 997;
  return TONES[hash % TONES.length];
}

const dayNumFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
});

function fmtHours(minutes: number | null | undefined) {
  if (minutes == null) return null;
  return `${Math.floor(minutes / 60)} ชม. ${minutes % 60} น.`;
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
  const shopCode = first(params.shopCode)?.trim() || "";
  const gradeRaw = first(params.gradeLevel)?.trim();
  const gradeLevel = gradeRaw && /^\d+$/.test(gradeRaw) ? Number(gradeRaw) : undefined;
  const section = first(params.section)?.trim() || "";
  const status = first(params.status)?.trim() || "all";

  const todayKey = bangkokDateKey();
  const todayDate = new Date(`${todayKey}T00:00:00.000Z`);
  const recentStart = new Date(todayDate);
  recentStart.setUTCDate(recentStart.getUTCDate() - 13);
  const tomorrow = new Date(todayDate);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const { month: curMonth, year: curYear } = monthYear(new URLSearchParams());
  const rosterWhere = await buildUserFilter({ role: "STUDENT" });

  const [students, todayAtt, todayLeaves, monthMoneyTotals, recentAttendance] =
    await Promise.all([
      listUsers({ ...rosterWhere, isActive: true, ...(academicTermId ? { enrollments: { some: { academicTermId } } } : {}) }, 0, 500, academicTermId),
      listAdminAttendance(
        await buildAdminAttendanceFilter({
          date: todayKey,
          shopCode,
          gradeLevel,
          section,
          academicTermId,
        }),
        0,
        1000,
        "asc",
        academicTermId,
      ),
      listAdminLeaves(
        {
          ...await buildAdminLeaveFilter({
            shopCode,
            gradeLevel,
            section,
            academicTermId,
          }),
          startDate: { lte: todayDate },
          endDate: { gte: todayDate },
        },
        0,
        500,
        academicTermId,
      ),
      sumAdminMoneyEntries(
        await buildAdminMoneyFilter(curMonth, curYear, { academicTermId }),
      ),
      listAdminAttendance(
        await buildAdminAttendanceFilter({
          monthRange: { gte: recentStart, lt: tomorrow },
          shopCode,
          gradeLevel,
          section,
          academicTermId,
        }),
        0,
        5000,
        "asc",
        academicTermId,
      ),
    ]);

  const [shops, classGroupOptions] = await Promise.all([listShopCodes(academicTermId), listClassGroupFilters(academicTermId)]);
  const shopOptions = shops.map((row) => row);

  const attByUser = new Map(todayAtt.items.map((a) => [a.userId, a]));
  const leaveByUser = new Map(todayLeaves.items.map((l) => [l.userId, l]));

  type Row = {
    id: string;
    name: string;
    studentId: string;
    shop: string;
    grade: string;
    checkIn: string;
    checkOut: string;
    hours: string | null;
    working: boolean;
    status: RowStatus;
  };

  const inScope = students.items.filter(
    (u) => (!shopCode || u.shopCode === shopCode) && (!gradeLevel || u.yearLevel === gradeLevel) && (!section || u.section === section),
  );

  const allRows: Row[] = inScope.map((u) => {
    const att = attByUser.get(u.id);
    const leave = leaveByUser.get(u.id);
    let s: RowStatus = "not-in";
    if (att?.checkOutAt) s = "done";
    else if (att) s = "working";
    else if (leave?.type === "SICK") s = "leave-sick";
    else if (leave?.type === "PERSONAL") s = "leave-personal";
    else if (leave) s = "leave-holiday";
    const hours = att?.workMinutes != null ? fmtHours(att.workMinutes) : null;
    return {
      id: u.id,
      name: `${u.firstName} ${u.lastName}`,
      studentId: u.studentId ?? "–",
      shop: u.shopCode ?? "–",
      grade: u.yearLevel ? String(u.yearLevel) : "–",
      checkIn: att ? formatTime(att.checkInAt) : "–",
      checkOut: att?.checkOutAt ? formatTime(att.checkOutAt) : "–",
      hours,
      working: !!att && !att.checkOutAt,
      status: s,
    };
  });

  const checkedIn = allRows.filter((r) => r.status === "done" || r.status === "working").length;
  const workingCount = allRows.filter((r) => r.status === "working").length;
  const checkedOutCount = allRows.filter((r) => r.status === "done").length;
  const onLeave = allRows.filter((r) => r.status.startsWith("leave")).length;
  const notIn = allRows.length - checkedIn - onLeave;
  const pct1 = (n: number) =>
    allRows.length === 0 ? "0.0%" : `${((n / allRows.length) * 100).toFixed(1)}%`;

  const matchStatus = (r: Row) => {
    if (status === "in") return r.status === "done" || r.status === "working";
    if (status === "not") return r.status === "not-in";
    if (status === "leave") return r.status.startsWith("leave");
    return true;
  };
  const filtered = allRows.filter(matchStatus);
  // การเงินเดือนนี้
  let inCents = 0;
  let outCents = 0;
  for (const e of monthMoneyTotals) {
    const c = amountToCents(String(e.amount));
    if (e.direction === "IN") inCents += c;
    else outCents += c;
  }
  const spentCents = inCents - outCents;
  const spentPct = inCents === 0 ? 0 : Math.max(0, Math.round((spentCents / inCents) * 100));
  const linkBase: Record<string, string> = {
    ...(academicTermId ? { academicTermId } : {}),
    ...(shopCode ? { shopCode } : {}),
    ...(gradeLevel ? { gradeLevel: String(gradeLevel) } : {}),
    ...(section ? { section } : {}),
  };

  const pillHref = (value: string) =>
    `/admin?${new URLSearchParams(value === "all" ? linkBase : { ...linkBase, status: value }).toString()}`;

  const dailyAttendanceCounts = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(recentStart);
    day.setUTCDate(recentStart.getUTCDate() + index);
    const key = day.toISOString().slice(0, 10);
    const people = new Set(
      recentAttendance.items
        .filter((record) => bangkokDateKey(record.workDate) === key)
        .map((record) => record.userId),
    );
    return { key, day: dayNumFmt.format(day), count: people.size, today: key === todayKey };
  });
  const recentCheckins = [...todayAtt.items]
    .sort((a, b) => b.checkInAt.getTime() - a.checkInAt.getTime())
    .slice(0, 5);
  const notCheckedInRows = allRows.filter((row) => row.status === "not-in");
  const visibleNotCheckedInRows = status === "not" ? notCheckedInRows : notCheckedInRows.slice(0, 6);

  const currency = (cents: number) => `฿${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const maxDailyCount = Math.max(...dailyAttendanceCounts.map((day) => day.count), 1);

  return (
    <main className="ov-dashboard">
      <header className="ov-head">
        <div>
          <h1>แดชบอร์ดผู้ดูแล</h1>
          <p>ภาพรวมการฝึกงานภาคสนาม · {formatThaiHeader()}</p>
        </div>
        <div className="ov-head-actions">
          <ShopSelect value={shopCode} options={shopOptions} termId={academicTermId ?? ""} terms={terms} baseParams={{ ...(academicTermId ? { academicTermId } : {}), ...(status !== "all" ? { status } : {}) }} gradeLevel={gradeLevel ? String(gradeLevel) : ""} section={section} classGroupOptions={classGroupOptions} showClassFilters={false} />
          <ExportCsvButton
            filename={`overview-${todayKey}.csv`}
            headers={["ชื่อ", "ร้าน", "เช็กอิน", "เช็กเอาท์", "ชั่วโมงทำงาน", "สถานะ"]}
            rows={filtered.map((r) => [r.name, r.shop, r.checkIn, r.checkOut, r.hours ?? (r.working ? "กำลังนับเวลา" : "–"), r.status === "done" ? "ครบ" : r.status === "working" ? "กำลังทำงาน" : r.status === "not-in" ? "ยังไม่เช็กอิน" : LEAVE_PILL[r.status].label])}
          />
        </div>
      </header>

      <section className="ov-stat-grid" aria-label="สรุปวันนี้">
        <article className="card ov-stat"><span>นักศึกษาทั้งหมด</span><strong>{allRows.length}</strong><small>คน · ภาคเรียนปัจจุบัน</small></article>
        <article className="card ov-stat"><span>เช็กอินแล้ว</span><strong className="green">{checkedIn}</strong><small>{pct1(checkedIn)} ของทั้งหมด</small></article>
        <article className="card ov-stat"><span>กำลังทำงาน</span><strong className="blue">{workingCount}</strong><small>ยังไม่เช็กเอาท์</small></article>
        <article className="card ov-stat"><span>ยังไม่เช็กอิน</span><strong className="orange">{notIn}</strong><small>รอติดตาม</small></article>
        <article className="card ov-stat"><span>ลาวันนี้</span><strong className="slate">{onLeave}</strong><small>ลา · วันหยุด · สายที่กำหนด</small></article>
      </section>

      <div className="ov-main-grid">
        <section className="card ov-analytics" aria-label="สถานะและอัตราการเช็กอิน">
          <div className="ov-section-title"><h2>สถานะการเข้างานวันนี้</h2><span>รวม {allRows.length} คน</span></div>
          <div className="ov-status-bar" role="img" aria-label={`กำลังทำงาน ${workingCount} คน เช็กเอาท์แล้ว ${checkedOutCount} คน ยังไม่เช็กอิน ${notIn} คน ลา ${onLeave} คน`}>
            <span className="working" style={{ width: pct1(workingCount) }} />
            <span className="checked" style={{ width: pct1(checkedOutCount) }} />
            <span className="absent" style={{ width: pct1(notIn) }} />
            <span className="leave" style={{ width: pct1(onLeave) }} />
          </div>
          <div className="ov-status-legend">
            <span><i className="working" />กำลังทำงาน <b>{workingCount}</b></span>
            <span><i className="checked" />เช็กเอาท์แล้ว <b>{checkedOutCount}</b></span>
            <span><i className="absent" />ยังไม่เช็กอิน <b>{notIn}</b></span>
            <span><i className="leave" />ลา <b>{onLeave}</b></span>
          </div>
          <div className="ov-chart-heading"><h3>อัตราการเช็กอิน 14 วันล่าสุด</h3><span>% ของนักศึกษาทั้งหมด</span></div>
          <div className="ov-chart" role="img" aria-label="จำนวนผู้เช็กอินในช่วง 14 วันที่ผ่านมา">
            <div className="ov-chart-y"><span>{maxDailyCount}</span><span>{Math.round(maxDailyCount / 2)}</span><span>0</span></div>
            <div className="ov-chart-bars">
              {dailyAttendanceCounts.map((day) => <div className="ov-chart-column" key={day.key} title={`${day.day}: ${day.count} คน`}>
                <span className={day.today ? "today" : ""} style={{ height: `${Math.max(day.count ? 8 : 2, day.count / maxDailyCount * 100)}%` }} />
                <small>{day.day}</small>
              </div>)}
            </div>
          </div>
        </section>

        <section className="card ov-finance" aria-label="เงินส่วนตัวของนักศึกษา">
          <h2>เงินส่วนตัวของนักศึกษา</h2>
          <p>คงเหลือรวมเดือนนี้</p>
          <strong className="ov-finance-total">{currency(outCents)}</strong>
          <div className="ov-finance-row"><span>ยอดนำเข้า</span><strong>{currency(inCents)}</strong></div>
          <div className="ov-finance-row"><span>ยอดคงเหลือ</span><strong>{currency(outCents)}</strong></div>
          <div className="ov-finance-row"><span>ใช้ไป {spentPct}%</span><strong>{currency(spentCents)}</strong></div>
          <div className="ov-money-bar" role="img" aria-label={`ใช้ไป ${spentPct}% ของเงินที่นำเข้า`}><span style={{ width: `${Math.min(100, spentPct)}%` }} /></div>
          <Link href="/admin/finance">ดูรายละเอียดทั้งหมด →</Link>
        </section>
      </div>

      <div className="ov-bottom-grid">
        <section id="not-checked-in-list" className="card ov-table-card" aria-label="นักศึกษาที่ยังไม่เช็กอินวันนี้">
          <div className="ov-section-title"><h2>{status === "not" ? `รายชื่อผู้ยังไม่เช็กอินวันนี้ (${notIn})` : "ยังไม่ได้เช็กอินวันนี้"}</h2><Link href={`${pillHref("not")}#not-checked-in-list`}>ดู {notIn} คน →</Link></div>
          {visibleNotCheckedInRows.length ? <div className="ov-table-scroll"><table className="ov-compact-table">
            <thead><tr><th>ชื่อ–นามสกุล</th><th>รหัสนักศึกษา</th><th>สาขา</th><th>ชั้นปี</th><th>สถานะ</th></tr></thead>
            <tbody>{visibleNotCheckedInRows.map((row) => <tr key={row.id}>
              <td><span className="ov-user"><span className="ov-avatar" data-tone={toneOf(row.id)}>{row.name.charAt(0)}</span>{row.name}</span></td>
              <td>{row.studentId}</td><td>{row.shop}</td><td>{row.grade}</td><td><span className="ov-mini-badge">รอเช็กอิน</span></td>
            </tr>)}</tbody>
          </table></div> : <p className="ov-empty">นักศึกษาเช็กอินครบแล้ว</p>}
        </section>

        <section className="card ov-latest" aria-label="เช็กอินล่าสุด">
          <div className="ov-section-title"><h2>เช็กอินล่าสุด</h2><Link href={`/admin/attendance?date=${todayKey}`}>ดูทั้งหมด →</Link></div>
          {recentCheckins.length ? <ul>{recentCheckins.map((record) => <li key={record.id}>
            <span className="ov-latest-avatar">{record.user.firstName.charAt(0)}</span>
            <span className="ov-latest-copy"><strong>{record.user.firstName} {record.user.lastName}</strong><small>{record.user.shopCode ?? "–"} · {formatTime(record.checkInAt)} น.</small></span>
            <span className={`ov-mini-badge${record.checkOutAt ? " done" : ""}`}>{record.checkOutAt ? "ครบ" : "ทำงาน"}</span>
          </li>)}</ul> : <p className="ov-empty">ยังไม่มีรายการเช็กอินวันนี้</p>}
        </section>
      </div>
    </main>
  );
}
