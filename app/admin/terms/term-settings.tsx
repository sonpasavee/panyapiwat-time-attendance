"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { ConfirmDialog, useFeedback } from "../../components/feedback";
import { LoadingSpinner } from "../../components/loading-spinner";

export type TermSetting = {
  id: string;
  academicYear: number;
  semester: number;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
};

function termLabel(term: Pick<TermSetting, "semester" | "academicYear">) {
  return `เทอม ${term.semester}/${term.academicYear}`;
}

function formatTermRange(startDate: string, endDate: string) {
  const format = (value: string) => new Intl.DateTimeFormat("th-TH", {
    weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
  const days = Math.floor((Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${startDate}T00:00:00.000Z`)) / 86_400_000) + 1;
  return { label: `${format(startDate)} – ${format(endDate)}`, days };
}

function TermControls({
  term,
  compact = false,
  selected = false,
  onSelect,
  studentCount = 0,
  enrolledCount = 0,
  eligibleCount = 0,
  enrollment,
  activeTermLabel,
}: {
  term: TermSetting;
  compact?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  studentCount?: number;
  enrolledCount?: number;
  eligibleCount?: number;
  enrollment?: ReactNode;
  activeTermLabel?: string;
}) {
  const router = useRouter();
  const feedback = useFeedback();
  const [startDate, setStartDate] = useState(term.startDate ?? "");
  const [endDate, setEndDate] = useState(term.endDate ?? "");
  const [savedDates, setSavedDates] = useState({
    startDate: term.startDate ?? "",
    endDate: term.endDate ?? "",
  });
  const [error, setError] = useState("");
  const [dateFieldErrors, setDateFieldErrors] = useState<{ startDate?: string; endDate?: string }>({});
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [isActivateConfirmOpen, setIsActivateConfirmOpen] = useState(false);
  const [isDeactivateConfirmOpen, setIsDeactivateConfirmOpen] = useState(false);
  const [deactivationAcknowledged, setDeactivationAcknowledged] = useState(false);
  const hasUnsavedDates =
    startDate !== savedDates.startDate || endDate !== savedDates.endDate;
  const dateRange = startDate && endDate && startDate <= endDate
    ? formatTermRange(startDate, endDate)
    : null;

  if (compact) {
    return (
      <li className={`terms-setting terms-setting-summary${selected ? " selected" : ""}`}>
        <button type="button" className="terms-term-summary" onClick={onSelect} aria-pressed={selected}>
          <span className="terms-setting-title">
            <strong>เทอม {term.semester}/{term.academicYear}</strong>
            <small>{term.startDate && term.endDate ? `${formatTermDate(term.startDate)} – ${formatTermDate(term.endDate)}` : "ยังไม่ได้กำหนดช่วงวันที่"}</small>
            <small>{studentCount} คน</small>
          </span>
          {term.isActive ? <span className="terms-active-badge">กำลังใช้งาน</span> : <span className="terms-badge">ยังไม่เปิดใช้</span>}
        </button>
      </li>
    );
  }

  async function saveDates() {
    if (isSaving) return false;
    if (!hasUnsavedDates) return true;
    setError("");
    setMessage("");
    if (!startDate || !endDate) {
      setDateFieldErrors({
        startDate: startDate ? undefined : "กรุณาระบุวันเริ่มเทอม",
        endDate: endDate ? undefined : "กรุณาระบุวันสิ้นสุดเทอม",
      });
      return false;
    }
    if (startDate > endDate) {
      setDateFieldErrors({ startDate: "วันเริ่มต้องไม่อยู่หลังวันสิ้นสุดเทอม", endDate: "กรุณาเลือกช่วงวันที่ให้ถูกต้อง" });
      return false;
    }
    setIsSaving(true);
    try {
      const response = await fetch(`/api/admin/academic-terms/${term.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: startDate || null,
          endDate: endDate || null,
        }),
      });
      await response.json();
      if (!response.ok) {
        feedback.error("บันทึกวันที่ไม่สำเร็จ", "กรุณาตรวจสอบช่วงวันที่แล้วลองอีกครั้ง");
        return false;
      }
      setSavedDates({ startDate, endDate });
      setMessage("");
      feedback.success(`บันทึกวันที่ของเทอม ${term.semester}/${term.academicYear} แล้ว`);
      return true;
    } catch {
      feedback.error("บันทึกวันที่ไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function activate() {
    if (isActivating || !startDate || !endDate) return;
    setError("");
    setMessage("");
    setIsActivating(true);
    try {
      if (hasUnsavedDates && !(await saveDates())) return;
      const response = await fetch(
        `/api/admin/academic-terms/${term.id}/activate`,
        { method: "POST" },
      );
      await response.json();
      if (!response.ok) {
        feedback.error("เปิดใช้เทอมไม่สำเร็จ", "กรุณาตรวจสอบวันที่ของเทอมแล้วลองอีกครั้ง");
        return;
      }
      feedback.success(`เปิดใช้เทอม ${term.semester}/${term.academicYear} แล้ว`);
      setIsActivateConfirmOpen(false);
      router.refresh();
    } catch {
      feedback.error("เปิดใช้เทอมไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
    } finally {
      setIsActivating(false);
    }
  }

  async function deactivate() {
    if (isDeactivating || !term.isActive || !deactivationAcknowledged) return;

    setError("");
    setMessage("");
    setIsDeactivating(true);
    try {
      const response = await fetch(`/api/admin/academic-terms/${term.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      await response.json();
      if (!response.ok) {
        feedback.error("ปิดเทอมไม่สำเร็จ", "กรุณาลองอีกครั้ง หากยังพบปัญหาให้ติดต่อผู้ดูแลระบบ");
        return;
      }
      setStartDate(term.startDate ?? "");
      setEndDate(term.endDate ?? "");
      setSavedDates({
        startDate: term.startDate ?? "",
        endDate: term.endDate ?? "",
      });
      feedback.success(`ปิดการใช้งานเทอม ${term.semester}/${term.academicYear} แล้ว`);
      setIsDeactivateConfirmOpen(false);
      router.refresh();
    } catch {
      feedback.error("ปิดเทอมไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
    } finally {
      setIsDeactivating(false);
    }
  }

  const datesComplete = Boolean(savedDates.startDate && savedDates.endDate && savedDates.startDate <= savedDates.endDate);
  const enrollmentComplete = eligibleCount > 0 && enrolledCount >= eligibleCount;

  return (
    <div className="terms-setting terms-setting-detail">
      <div className="terms-workflow">
        <section className="terms-workflow-step">
          <div className="terms-step-heading">
            <span className={datesComplete ? "terms-step-number complete" : "terms-step-number"} aria-hidden="true">{datesComplete ? "✓" : "1"}</span>
            <h3>ตั้งวันที่เทอม</h3>
            {term.isActive ? <span className="terms-active-badge">กำลังใช้งาน</span> : null}
          </div>
          <div className="terms-date-fields">
            <div>
              <label htmlFor={`term-start-${term.id}`}>วันเริ่มเทอม</label>
              <input
                id={`term-start-${term.id}`}
                type="date"
                aria-invalid={Boolean(dateFieldErrors.startDate)}
                aria-describedby={dateFieldErrors.startDate ? `term-start-error-${term.id}` : undefined}
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  setDateFieldErrors(current => ({ ...current, startDate: undefined }));
                  setError("");
                  setMessage("");
                }}
              />
              {dateFieldErrors.startDate ? <small id={`term-start-error-${term.id}`} className="terms-field-error">{dateFieldErrors.startDate}</small> : null}
            </div>
            <span className="terms-date-arrow" aria-hidden="true">→</span>
            <div>
              <label htmlFor={`term-end-${term.id}`}>วันสิ้นสุดเทอม</label>
              <input
                id={`term-end-${term.id}`}
                type="date"
                aria-invalid={Boolean(dateFieldErrors.endDate)}
                aria-describedby={dateFieldErrors.endDate ? `term-end-error-${term.id}` : undefined}
                value={endDate}
                onChange={(event) => {
                  setEndDate(event.target.value);
                  setDateFieldErrors(current => ({ ...current, endDate: undefined }));
                  setError("");
                  setMessage("");
                }}
              />
              {dateFieldErrors.endDate ? <small id={`term-end-error-${term.id}`} className="terms-field-error">{dateFieldErrors.endDate}</small> : null}
            </div>
            <button type="button" className="terms-save-dates-button"
              disabled={!hasUnsavedDates || !startDate || !endDate || startDate > endDate || isSaving || isActivating || isDeactivating}
              onClick={() => void saveDates()}>
              {isSaving ? <><LoadingSpinner size={18} hideText label="กำลังบันทึกวันที่" />กำลังบันทึก...</> : "บันทึกวันที่"}
            </button>
          </div>
          {dateRange ? <div className="terms-date-range" aria-live="polite"><strong>{dateRange.label}</strong><span>{dateRange.days} วัน</span></div> : null}
          <p className="terms-muted">จำนวนวันนับรวมวันเริ่มและวันสิ้นสุด</p>
        </section>

        <section className="terms-workflow-step">
          <div className="terms-step-heading">
            <span className={enrollmentComplete ? "terms-step-number complete" : "terms-step-number"} aria-hidden="true">{enrollmentComplete ? "✓" : "2"}</span>
            <h3>เพิ่มนักศึกษาเข้าเทอม</h3>
          </div>
          <div className={enrollmentComplete ? "terms-enrollment-progress complete" : "terms-enrollment-progress"}>
            <div>
              <strong>เพิ่มแล้ว {enrolledCount} จาก {eligibleCount} คน</strong>
              <small>นักศึกษาจากเทอมก่อนที่สามารถเพิ่มเข้าเทอมนี้</small>
            </div>
            {enrollment}
          </div>
        </section>

        <section className="terms-workflow-step">
          <div className="terms-step-heading">
            <span className={term.isActive ? "terms-step-number complete" : "terms-step-number"} aria-hidden="true">{term.isActive ? "✓" : "3"}</span>
            <h3>เปิดใช้งาน</h3>
          </div>
          <div className="terms-activation-row">
            <p>{term.isActive
              ? `${termLabel(term)} เปิดใช้งานอยู่แล้ว`
              : `เมื่อเปิดใช้ ${termLabel(term)} จะเข้ามาแทน${activeTermLabel ?? "เทอมที่เปิดใช้อยู่"} และควรเพิ่มนักศึกษาให้ครบก่อน`}</p>
            {term.isActive ? (
              <button type="button" className="terms-deactivate-button"
                disabled={isSaving || isActivating || isDeactivating}
                onClick={() => {
                  setError("");
                  setDeactivationAcknowledged(false);
                  setIsDeactivateConfirmOpen(true);
                }}>
                {isDeactivating ? <><LoadingSpinner size={18} hideText label="กำลังปิดเทอม" />กำลังปิด...</> : "ปิดการใช้งาน"}
              </button>
            ) : (
              <button type="button" className="terms-activate-button"
                disabled={!startDate || !endDate || startDate > endDate || hasUnsavedDates || isSaving || isActivating || isDeactivating}
                onClick={() => {
                  setError("");
                  setIsActivateConfirmOpen(true);
                }}>
                {isActivating ? <><LoadingSpinner size={18} hideText label="กำลังเปิดใช้เทอม" />กำลังเปิดใช้...</> : "เปิดใช้เทอมนี้"}
              </button>
            )}
          </div>
        </section>
      </div>
      {error ? <p role="alert" className="terms-alert">{error}</p> : null}
      {message ? <p role="status" className="terms-success">{message}</p> : null}
      <ConfirmDialog open={isActivateConfirmOpen} title={`เปิดใช้เทอม ${term.semester}/${term.academicYear}?`}
        description={`${activeTermLabel ?? "ยังไม่มีเทอมที่เปิดใช้อยู่"} ที่ใช้อยู่จะถูกแทนที่${eligibleCount > enrolledCount ? ` โดยตอนนี้เพิ่มนักศึกษาแล้ว ${enrolledCount} จาก ${eligibleCount} คน` : ""}`}
        confirmLabel={isActivating ? "กำลังเปิดใช้..." : "เปิดใช้เทอม"}
        onCancel={() => setIsActivateConfirmOpen(false)} onConfirm={() => void activate()} busy={isActivating || isSaving} />
      {isDeactivateConfirmOpen ? (
        <div className="terms-modal-backdrop" role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isDeactivating) setIsDeactivateConfirmOpen(false);
          }}>
          <section className="terms-action-modal danger" role="dialog" aria-modal="true"
            aria-labelledby={`deactivate-term-title-${term.id}`} tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Escape" && !isDeactivating) setIsDeactivateConfirmOpen(false);
            }}>
            <header className="terms-action-heading">
              <span className="terms-action-icon danger" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v10" /><path d="M6.2 5.8a8 8 0 1 0 11.6 0" />
                </svg>
              </span>
              <div>
                <h2 id={`deactivate-term-title-${term.id}`}>ปิดการใช้งาน{termLabel(term)}?</h2>
                <p>ตรวจสอบผลที่จะเกิดขึ้นก่อนยืนยัน</p>
              </div>
            </header>
            <div className="terms-action-warning">
              เมื่อปิดการใช้งาน <strong>{termLabel(term)}</strong> นักศึกษาจะไม่สามารถลงเวลาในเทอมนี้ได้อีก ข้อมูลที่บันทึกไว้จะยังคงอยู่ในระบบ
            </div>
            <label className="terms-deactivate-ack">
              <input type="checkbox" checked={deactivationAcknowledged}
                onChange={(event) => setDeactivationAcknowledged(event.target.checked)} />
              <span>ฉันเข้าใจและต้องการปิดการใช้งานเทอมนี้</span>
            </label>
            {error ? <p role="alert" className="terms-alert">{error}</p> : null}
            <footer className="terms-action-buttons">
              <button type="button" className="terms-confirm-cancel" autoFocus disabled={isDeactivating}
                onClick={() => setIsDeactivateConfirmOpen(false)}>ยกเลิก</button>
              <button type="button" className="terms-danger-confirm"
                disabled={isDeactivating || !deactivationAcknowledged}
                onClick={() => void deactivate()}>{isDeactivating ? "กำลังปิดเทอม..." : "ปิดการใช้งานเทอม"}</button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function formatTermDate(value: string) {
  if (!value) return "ยังไม่กำหนด";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export default function TermSettings({
  terms,
  studentCounts,
  selectedTermId,
  enrolledCount,
  eligibleCount,
  enrollment,
  activeTermLabel,
}: {
  terms: TermSetting[];
  studentCounts: Record<string, number>;
  selectedTermId: string;
  enrolledCount: number;
  eligibleCount: number;
  enrollment: ReactNode;
  activeTermLabel?: string;
}) {
  const router = useRouter();
  const selectedTerm = terms.find((term) => term.id === selectedTermId) ?? terms[0];

  if (!selectedTerm) return null;

  return (
    <div className="terms-settings-board">
      <aside className="terms-term-list" aria-label="รายการภาคเรียน">
        <ul className="terms-settings-list">
          {terms.map((term) => (
            <TermControls
              key={term.id}
              term={term}
              compact
              selected={selectedTerm.id === term.id}
              studentCount={studentCounts[term.id] ?? 0}
              onSelect={() => router.push(`/admin/terms?targetTermId=${encodeURIComponent(term.id)}`)}
            />
          ))}
        </ul>
      </aside>
      <section className="terms-term-detail" aria-label={`รายละเอียด${termLabel(selectedTerm)}`}>
        <TermControls
          key={selectedTerm.id}
          term={selectedTerm}
          studentCount={studentCounts[selectedTerm.id] ?? 0}
          enrolledCount={enrolledCount}
          eligibleCount={eligibleCount}
          enrollment={enrollment}
          activeTermLabel={activeTermLabel}
        />
      </section>
    </div>
  );
}
