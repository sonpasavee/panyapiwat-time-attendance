"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LoadingSpinner } from "../../components/loading-spinner";
import { useFeedback } from "../../components/feedback";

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
  const feedback = useFeedback();
  const [academicYear, setAcademicYear] = useState(initialAcademicYear);
  const [semester, setSemester] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ startDate?: string; endDate?: string }>({});

  function closeModal() {
    if (isSubmitting) return;
    setIsOpen(false);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const nextFieldErrors = {
      startDate: startDate ? undefined : "กรุณาระบุวันเริ่มเทอม",
      endDate: endDate ? undefined : "กรุณาระบุวันสิ้นสุดเทอม",
    };
    setFieldErrors(nextFieldErrors);
    if (!startDate || !endDate) {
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
        feedback.error("สร้างภาคเรียนไม่สำเร็จ", "กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง");
        return;
      }
      feedback.success(`สร้างเทอม ${semester}/${academicYear} แล้ว`);

      if (startDate && endDate) {
        const dateResponse = await fetch(`/api/admin/academic-terms/${result.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ startDate, endDate }),
        });
        await dateResponse.json();
        if (!dateResponse.ok) {
          feedback.error("บันทึกวันที่ของเทอมไม่สำเร็จ", "สร้างเทอมแล้ว กรุณากลับมาตั้งวันที่อีกครั้ง");
          setIsOpen(false);
          router.refresh();
          return;
        }
        feedback.success(`บันทึกวันที่ของเทอม ${semester}/${academicYear} แล้ว`);
      }

      setMessage("");
      setIsOpen(false);
      router.refresh();
    } catch {
      feedback.error("สร้างภาคเรียนไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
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
            <form onSubmit={handleSubmit} className="terms-create-modal-form" noValidate>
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
                    <input required aria-invalid={Boolean(fieldErrors.startDate)} aria-describedby={fieldErrors.startDate ? "create-term-start-error" : undefined} type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setFieldErrors(current => ({ ...current, startDate: undefined })); }} />
                    {fieldErrors.startDate ? <small id="create-term-start-error" className="terms-field-error">{fieldErrors.startDate}</small> : null}
                    {startDate ? <small className="terms-create-date-preview">{formatDate(startDate)}</small> : null}
                </label>
                <label>
                  วันสิ้นสุดเทอม
                    <input required aria-invalid={Boolean(fieldErrors.endDate)} aria-describedby={fieldErrors.endDate ? "create-term-end-error" : undefined} type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setFieldErrors(current => ({ ...current, endDate: undefined })); }} />
                    {fieldErrors.endDate ? <small id="create-term-end-error" className="terms-field-error">{fieldErrors.endDate}</small> : null}
                    {endDate ? <small className="terms-create-date-preview">{formatDate(endDate)}</small> : null}
                </label>
              </div>
              <p className="terms-create-hint">ตั้งค่าวันภายหลังได้ แต่ต้องกำหนดก่อนเปิดใช้งาน และช่วงวันนี้ใช้กับการลงเวลา รายงาน การเงิน และการลา</p>
              {error ? <p role="alert" className="terms-alert">{error}</p> : null}
              <footer className="terms-action-buttons">
                <button type="button" className="terms-confirm-cancel" autoFocus disabled={isSubmitting}
                  onClick={closeModal}>ยกเลิก</button>
                <button type="submit" className="terms-primary" disabled={isSubmitting}>
                  {isSubmitting ? <><LoadingSpinner size={18} hideText label="กำลังสร้างภาคเรียน" />กำลังสร้าง...</> : `สร้างภาคเรียน ${semester}/${academicYear}`}
                </button>
              </footer>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
