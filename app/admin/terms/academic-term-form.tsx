"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type ExistingTermRange = {
  academicYear: number;
  semester: number;
  startDate: string | null;
  endDate: string | null;
};

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export default function AcademicTermForm({
  initialAcademicYear,
  existingTerms,
}: {
  initialAcademicYear: number;
  existingTerms: ExistingTermRange[];
}) {
  const router = useRouter();
  const [academicYear, setAcademicYear] = useState(initialAcademicYear);
  const [semester, setSemester] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  function closeModal() {
    if (isSubmitting) return;
    setIsOpen(false);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!startDate || !endDate) {
      setError("กรุณาระบุวันเริ่มและวันสิ้นสุดเทอม");
      return;
    }
    if (startDate > endDate) {
      setError("วันเริ่มเทอมต้องไม่อยู่หลังวันสิ้นสุดเทอม");
      return;
    }
    const overlappingTerm = existingTerms.find(term =>
      term.startDate && term.endDate && startDate <= term.endDate && endDate >= term.startDate,
    );
    if (overlappingTerm) {
      setError(`ช่วงวันที่ซ้อนกับเทอม ${overlappingTerm.semester}/${overlappingTerm.academicYear}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/academic-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicYear: Number(academicYear), semester }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message ?? "สร้างภาคเรียนไม่สำเร็จ");
        return;
      }

      if (startDate && endDate) {
        const dateResponse = await fetch(`/api/admin/academic-terms/${result.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ startDate, endDate }),
        });
        const dateResult = await dateResponse.json();
        if (!dateResponse.ok) {
          setMessage(
            `สร้างภาคเรียนแล้ว แต่บันทึกช่วงวันไม่สำเร็จ: ${dateResult.error?.message ?? "กรุณาตั้งวันที่อีกครั้ง"}`,
          );
          setIsOpen(false);
          router.refresh();
          return;
        }
      }

      setMessage(`สร้างภาคเรียน ${semester}/${academicYear} สำเร็จ`);
      setIsOpen(false);
      router.refresh();
    } catch {
      setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="terms-create-control">
      <button
        type="button"
        className="terms-create-trigger"
        aria-expanded={isOpen}
        onClick={() => {
          setError("");
          setMessage("");
          setStartDate("");
          setEndDate("");
          setIsOpen(true);
        }}
      >
        <span aria-hidden="true">＋</span> สร้างภาคเรียนใหม่
      </button>
      {message ? <p role="status" className="terms-success">{message}</p> : null}
      {isOpen ? (
        <div
          className="terms-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            className="terms-action-modal terms-create-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-term-title"
            aria-describedby="create-term-description"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Escape") closeModal();
            }}
          >
            <header className="terms-action-heading">
              <span className="terms-action-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
                  <path d="M7.5 3v4M16.5 3v4M4 9.5h16M12 12v5m-2.5-2.5h5" />
                </svg>
              </span>
              <div>
                <h2 id="create-term-title">สร้างภาคเรียนใหม่</h2>
                <p id="create-term-description">กำหนดวันเริ่มและวันสิ้นสุดเพื่อควบคุมการลงเวลาและกรองข้อมูลของแต่ละเทอม</p>
              </div>
            </header>
            <form onSubmit={handleSubmit} className="terms-create-modal-form">
              <div className="terms-create-fields">
                <label>
                  ปีการศึกษา (พ.ศ.)
                  <select value={academicYear} onChange={(event) => setAcademicYear(Number(event.target.value))}>
                    {Array.from({ length: 201 }, (_, index) => 2500 + index).map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </label>
                <fieldset>
                  <legend>ภาคเรียน</legend>
                  <div className="terms-create-semester" role="group" aria-label="เลือกภาคเรียน">
                    {[1, 2].map((value) => (
                      <button type="button" key={value} aria-pressed={semester === value}
                        className={semester === value ? "active" : ""}
                        onClick={() => setSemester(value)}>
                        เทอม {value}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label>
                  วันเริ่มเทอม
                    <input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
                    {startDate ? <small className="terms-create-date-preview">{formatDate(startDate)}</small> : null}
                </label>
                <label>
                  วันสิ้นสุดเทอม
                    <input required type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
                    {endDate ? <small className="terms-create-date-preview">{formatDate(endDate)}</small> : null}
                </label>
              </div>
              <p className="terms-create-hint">ตั้งค่าวันภายหลังได้ แต่ต้องกำหนดก่อนเปิดใช้งาน และช่วงวันนี้ใช้กับการลงเวลา รายงาน การเงิน และการลา</p>
              {error ? <p role="alert" className="terms-alert">{error}</p> : null}
              <footer className="terms-action-buttons">
                <button type="button" className="terms-confirm-cancel" autoFocus disabled={isSubmitting}
                  onClick={closeModal}>ยกเลิก</button>
                <button type="submit" className="terms-primary" disabled={isSubmitting}>
                  {isSubmitting ? "กำลังสร้าง..." : `สร้างภาคเรียน ${semester}/${academicYear}`}
                </button>
              </footer>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
