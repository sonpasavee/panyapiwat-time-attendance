"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function AcademicTermForm() {
  const router = useRouter();
  const [academicYear, setAcademicYear] = useState(new Date().getFullYear() + 543);
  const [semester, setSemester] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setMessage(""); setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/academic-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicYear: Number(academicYear), semester }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message ?? "สร้างภาคเรียนไม่สำเร็จ"); return; }
      setMessage(`สร้างภาคเรียน ${semester}/${academicYear} สำเร็จ`);
      router.refresh();
    } catch {
      setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  }

  return <form onSubmit={handleSubmit} className="terms-create-form">
    <label htmlFor="academic-year" className="terms-form-label">ปีการศึกษา (พ.ศ.)</label>
    <div className="terms-year-stepper">
      <button type="button" aria-label="ลดปีการศึกษา" onClick={() => setAcademicYear(year => Math.max(2500, year - 1))}>−</button>
      <input id="academic-year" type="number" min={2500} max={2700} required value={academicYear}
        onChange={event => setAcademicYear(Number(event.target.value))} />
      <button type="button" aria-label="เพิ่มปีการศึกษา" onClick={() => setAcademicYear(year => Math.min(2700, year + 1))}>+</button>
    </div>
    <span className="terms-form-label">ภาคเรียน</span>
    <div className="terms-semester" role="group" aria-label="เลือกภาคเรียน">
      {[1, 2].map(value => <button type="button" key={value} aria-pressed={semester === value}
        className={semester === value ? "active" : ""} onClick={() => setSemester(value)}>เทอม {value}</button>)}
    </div>
    <div className="terms-preview"><span className="terms-calendar" aria-hidden="true">▦</span>
      <span><small>ภาคเรียนที่จะสร้าง</small><strong>เทอม {semester}/{academicYear}</strong></span></div>
    {error && <p role="alert" className="terms-alert">{error}</p>}
    {message && <p role="status" className="terms-success">{message}</p>}
    <button type="submit" className="terms-primary terms-create-button" disabled={isSubmitting}>
      {isSubmitting ? "กำลังสร้าง..." : `＋ สร้างภาคเรียน ${semester}/${academicYear}`}
    </button>
  </form>;
}
