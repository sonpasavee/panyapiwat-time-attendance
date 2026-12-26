"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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
  const days = Math.floor((Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${startDate}T00:00:00.000Z`)) / 86_400_000);
  return { label: `${format(startDate)} – ${format(endDate)}`, days };
}

function TermControls({
  term,
  compact = false,
  selected = false,
  onSelect,
}: {
  term: TermSetting;
  compact?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(term.startDate ?? "");
  const [endDate, setEndDate] = useState(term.endDate ?? "");
  const [savedDates, setSavedDates] = useState({
    startDate: term.startDate ?? "",
    endDate: term.endDate ?? "",
  });
  const [error, setError] = useState("");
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
            <span>ปีการศึกษา {term.academicYear}</span>
            <strong>{termLabel(term)}</strong>
            <small>{term.startDate && term.endDate ? `${formatTermDate(term.startDate)} – ${formatTermDate(term.endDate)}` : "ยังไม่ได้กำหนดช่วงวันที่"}</small>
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
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message ?? "บันทึกช่วงวันเทอมไม่สำเร็จ");
        return false;
      }
      setSavedDates({ startDate, endDate });
      setMessage("บันทึกช่วงวันเทอมแล้ว");
      return true;
    } catch {
      setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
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
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message ?? "เปิดใช้เทอมไม่สำเร็จ");
        return;
      }
      setMessage(`เปิดใช้${termLabel(term)}แล้ว`);
      setIsActivateConfirmOpen(false);
      router.refresh();
    } catch {
      setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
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
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message ?? "ปิดเทอมไม่สำเร็จ");
        return;
      }
      setStartDate(term.startDate ?? "");
      setEndDate(term.endDate ?? "");
      setSavedDates({
        startDate: term.startDate ?? "",
        endDate: term.endDate ?? "",
      });
      setMessage(`ปิดการใช้งาน${termLabel(term)}แล้ว`);
      setIsDeactivateConfirmOpen(false);
      router.refresh();
    } catch {
      setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setIsDeactivating(false);
    }
  }

  return (
    <li className="terms-setting terms-setting-detail">
      <div className="terms-setting-heading">
        <div className="terms-setting-title">
          <span>ปีการศึกษา {term.academicYear}</span>
          <strong>{termLabel(term)}</strong>
        </div>
        {term.isActive ? (
          <span className="terms-active-badge">กำลังใช้งาน</span>
        ) : (
          <span className="terms-badge">ยังไม่เปิดใช้</span>
        )}
      </div>
      <div className="terms-date-fields">
        <div>
          <label htmlFor={`term-start-${term.id}`}>วันเริ่มเทอม</label>
          <input
            id={`term-start-${term.id}`}
            type="date"
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              setError("");
              setMessage("");
            }}
          />
        </div>
        <span className="terms-date-arrow" aria-hidden="true">→</span>
        <div>
          <label htmlFor={`term-end-${term.id}`}>วันสิ้นสุดเทอม</label>
          <input
            id={`term-end-${term.id}`}
            type="date"
            value={endDate}
            onChange={(event) => {
              setEndDate(event.target.value);
              setError("");
              setMessage("");
            }}
          />
        </div>
      </div>
      {dateRange ? (
        <div className="terms-date-range" aria-live="polite">
          <strong>{dateRange.label}</strong><span>{dateRange.days} วัน</span>
        </div>
      ) : null}
      <p className="terms-muted">ช่วงนี้ใช้กำหนดวันลงเวลาและกรองรายงาน การเงิน และการลา</p>
      {hasUnsavedDates ? (
        <div className="terms-date-save-row">
          <span><i aria-hidden="true">ⓘ</i> ยังไม่ได้บันทึกวันที่</span>
          <button type="button" className="terms-save-dates-button"
            disabled={isSaving || isActivating || isDeactivating}
            onClick={() => void saveDates()}>
            {isSaving ? "กำลังบันทึกวันที่..." : "บันทึกวันที่"}
          </button>
        </div>
      ) : null}
      <div className={term.isActive ? "terms-setting-footer active" : "terms-setting-footer"}>
        {term.isActive ? (
          <>
            <span className="terms-currently-active"><i aria-hidden="true" />เปิดใช้งานอยู่</span>
            <button
              type="button"
              className="terms-deactivate-button"
              disabled={isSaving || isActivating || isDeactivating}
              onClick={() => {
                setError("");
                setDeactivationAcknowledged(false);
                setIsDeactivateConfirmOpen(true);
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2v10" /><path d="M6.2 5.8a8 8 0 1 0 11.6 0" />
              </svg>
              {isDeactivating ? "กำลังปิดการใช้งาน..." : "ปิดการใช้งาน"}
            </button>
          </>
        ) : startDate && endDate ? (
          <div className="terms-inactive-actions">
          <button
            type="button"
            className="terms-activate-button"
            disabled={isSaving || isActivating || isDeactivating || hasUnsavedDates}
            onClick={() => {
              setError("");
              setIsActivateConfirmOpen(true);
            }}
          >
            {isActivating ? "กำลังเปิดใช้เทอม..." : "เปิดใช้เทอมนี้"}
          </button>
          {hasUnsavedDates ? <p>บันทึกวันที่ก่อน จึงจะเปิดใช้เทอมได้</p> : null}
          </div>
        ) : (
          <div className="terms-inactive-actions">
            <p>กำหนดวันเริ่มและวันสิ้นสุดก่อนเปิดใช้</p>
            <button type="button" className="terms-activate-button" disabled>
              เปิดใช้เทอมนี้
            </button>
          </div>
        )}
      </div>
      {error ? <p role="alert" className="terms-alert">{error}</p> : null}
      {message ? <p role="status" className="terms-success">{message}</p> : null}
      {isActivateConfirmOpen ? (
        <div className="terms-modal-backdrop" role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isActivating) setIsActivateConfirmOpen(false);
          }}>
          <section className="terms-action-modal" role="dialog" aria-modal="true"
            aria-labelledby={`activate-term-title-${term.id}`} tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Escape" && !isActivating) setIsActivateConfirmOpen(false);
            }}>
            <header className="terms-action-heading">
              <span className="terms-action-icon success" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" />
                </svg>
              </span>
              <div>
                <h2 id={`activate-term-title-${term.id}`}>เปิดใช้{termLabel(term)}?</h2>
                <p>เทอมนี้จะเริ่มใช้งานในระบบ</p>
              </div>
            </header>
            <div className="terms-action-details">
              <div><span>ภาคเรียน</span><strong>{termLabel(term)}</strong></div>
              <div><span>วันเริ่มเทอม</span><strong>{formatTermDate(startDate)}</strong></div>
              <div><span>วันสิ้นสุดเทอม</span><strong>{formatTermDate(endDate)}</strong></div>
            </div>
            <p className="terms-action-note">ระบบจะใช้ช่วงวันที่นี้คำนวณวันลาแยกตามเทอม ตรวจสอบให้ถูกต้องก่อนเปิดใช้</p>
            {error ? <p role="alert" className="terms-alert">{error}</p> : null}
            <footer className="terms-action-buttons">
              <button type="button" className="terms-confirm-cancel" autoFocus disabled={isActivating}
                onClick={() => setIsActivateConfirmOpen(false)}>ยกเลิก</button>
              <button type="button" className="terms-primary" disabled={isActivating || isSaving}
                onClick={() => void activate()}>{isActivating ? "กำลังเปิดใช้..." : "เปิดใช้เทอมนี้"}</button>
            </footer>
          </section>
        </div>
      ) : null}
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
    </li>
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

export default function TermSettings({ terms }: { terms: TermSetting[] }) {
  const [selectedId, setSelectedId] = useState(terms[0]?.id ?? "");
  const selectedTerm = terms.find((term) => term.id === selectedId) ?? terms[0];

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
              onSelect={() => setSelectedId(term.id)}
            />
          ))}
        </ul>
      </aside>
      <section className="terms-term-detail" aria-label={`รายละเอียด${termLabel(selectedTerm)}`}>
        <TermControls key={selectedTerm.id} term={selectedTerm} />
      </section>
    </div>
  );
}
