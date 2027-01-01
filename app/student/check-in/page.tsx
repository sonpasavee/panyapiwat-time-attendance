import Link from "next/link";
import { cookies } from "next/headers";

import { requireStudentPage } from "@/lib/page-auth";
import { formatThaiHeader, formatTime } from "@/lib/format";
import { bangkokWorkDate } from "@/lib/time";
import { getAcademicTerms } from "@/services/user.service";
import { defaultAcademicTermId } from "@/services/academic-term.logic";
import { getTodayAttendance, listMyAttendance } from "@/services/attendance.service";
import { getLeaveForDate } from "@/services/leave.service";

import AttendanceForm from "../../components/attendance-form";
import WorkTimer from "../../components/work-timer";
import "./check-in.css";

function ClockIcon() {
  return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
}

function formatElapsed(start: Date | null | undefined, end?: Date | null) {
  if (!start) return "00:00:00";
  const seconds = Math.max(0, Math.floor(((end ?? new Date()).getTime() - start.getTime()) / 1000));
  const hours = Math.floor(seconds / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}:${remainder}`;
}

export default async function StudentCheckInPage() {
  const session = await requireStudentPage();
  const [today, terms] = await Promise.all([getTodayAttendance(session.id), getAcademicTerms()]);
  const requestedTerm = (await cookies()).get("studentAcademicTermId")?.value;
  const academicTermId = defaultAcademicTermId(terms, requestedTerm);
  const selectedTerm = terms.find((term) => term.id === academicTermId);
  const recent = await listMyAttendance(
    session.id,
    { userId: session.id, ...(academicTermId ? { academicTermId } : {}) },
    0,
    3,
  );
  const checkedIn = Boolean(today);
  const checkedOut = Boolean(today?.checkOutAt);
  const leave = await getLeaveForDate(session.id, today?.workDate ?? bangkokWorkDate());
  const action = checkedIn ? "check-out" : "check-in";
  const actionLabel = checkedIn ? "เช็กเอาท์" : "เช็กอิน";

  return (
    <main className="student-checkin-page">
      <header className="student-checkin-header">
        <span className="student-checkin-header-icon"><ClockIcon /></span>
        <div>
          <h1>{actionLabel}</h1>
          <p>{formatThaiHeader()}{selectedTerm ? ` · ภาค ${selectedTerm.semester}/${selectedTerm.academicYear}` : ""}</p>
        </div>
      </header>
      <div className="student-checkin-layout">
      <section className="card student-checkin-form-card" aria-label={`${actionLabel}เข้างาน`}>
        <div className="student-checkin-clock">
          <span className={`student-checkin-status${checkedIn && !checkedOut ? " is-working" : ""}`}>
            {checkedOut ? "บันทึกครบแล้ว" : checkedIn ? "กำลังทำงาน" : "ยังไม่ได้เช็กอิน"}
          </span>
          {checkedIn && !checkedOut && today?.checkInAt ? (
            <WorkTimer
              checkInAt={today.checkInAt.toISOString()}
              initialNow={Date.now()}
            />
          ) : (
            <strong>{formatElapsed(today?.checkInAt, checkedOut ? today?.checkOutAt : null)}</strong>
          )}
          <span>{checkedOut ? "บันทึกเวลาทำงานวันนี้ครบแล้ว" : "แนบรูปและกรอกข้อมูล แล้วกดยืนยันเพื่อเริ่มเวลา"}</span>
        </div>

        {checkedOut ? (
          <div className="student-checkin-complete" role="status">
            วันนี้เช็กอินและเช็กเอาท์ครบแล้ว
          </div>
        ) : (
          <AttendanceForm
            key={action}
            action={action}
            compact
            blockedMessage={leave ? `วันนี้มีรายการลา จึงไม่สามารถ${actionLabel}ได้` : undefined}
          />
        )}
      </section>
      <aside className="student-checkin-sidebar">
        <section className="card student-checkin-side-card" aria-labelledby="checkin-today-title">
          <h2 id="checkin-today-title">วันนี้</h2>
          <ol className="student-checkin-steps">
            <li className={checkedIn ? "is-done" : "is-current"}>
              <span className="student-checkin-step-dot">{checkedIn ? "✓" : ""}</span>
              <span><strong>เช็กอิน</strong><small>{checkedIn ? formatTime(today?.checkInAt) : "รอดำเนินการ"}</small></span>
            </li>
            <li className={checkedIn && !checkedOut ? "is-current" : checkedOut ? "is-done" : ""}>
              <span className="student-checkin-step-dot">{checkedOut ? "✓" : ""}</span>
              <span><strong>กำลังทำงาน</strong><small>{checkedIn ? `เริ่ม ${formatTime(today?.checkInAt)}` : "เริ่มเมื่อเช็กอิน"}</small></span>
            </li>
            <li className={checkedOut ? "is-done" : ""}>
              <span className="student-checkin-step-dot">{checkedOut ? "✓" : ""}</span>
              <span><strong>เช็กเอาท์</strong><small>{checkedOut ? formatTime(today?.checkOutAt) : "—"}</small></span>
            </li>
          </ol>
        </section>
        <section className="card student-checkin-side-card student-checkin-recent" aria-labelledby="checkin-recent-title">
          <h2 id="checkin-recent-title">ล่าสุด</h2>
          {recent.items.length > 0 ? <ul>{recent.items.map((item) => (
            <li key={item.id}><span>{new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short" }).format(item.workDate)}</span><span>{formatTime(item.checkInAt)} – {item.checkOutAt ? formatTime(item.checkOutAt) : "—"}</span></li>
          ))}</ul> : <p className="student-checkin-empty">ยังไม่มีประวัติ</p>}
          <Link href="/student/attendance">ดูประวัติทั้งหมด →</Link>
        </section>
      </aside>
      </div>
    </main>
  );
}
