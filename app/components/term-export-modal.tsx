"use client";

import { useEffect, useMemo, useState } from "react";
import { useFeedback } from "./feedback";
import { LoadingSpinner } from "./loading-spinner";
import "./term-export-modal.css";

export type ExportTermOption = {
  id: string;
  academicYear: number;
  semester: number;
  isActive?: boolean;
};
export type ExportKind = "overview" | "attendance" | "leaves" | "finance" | "hours";

export default function TermExportModal({
  title,
  subtitle,
  kind,
  terms,
  defaultTermId,
  filenamePrefix,
  month,
  year,
  filters = {},
  userId,
  triggerLabel = "ส่งออกข้อมูล",
}: {
  title: string;
  subtitle: string;
  kind: ExportKind;
  terms: ExportTermOption[];
  defaultTermId: string;
  filenamePrefix: string;
  month?: number;
  year?: number;
  filters?: Record<string, string>;
  userId?: string;
  triggerLabel?: string;
}) {
  const feedback = useFeedback();
  const [open, setOpen] = useState(false);
  const [termId, setTermId] = useState(defaultTermId || terms[0]?.id || "");
  const [scope, setScope] = useState<"term" | "month">("term");
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectedTerm = terms.find((term) => term.id === termId) ?? terms[0];
  const years = useMemo(() => [...new Set(terms.map((term) => term.academicYear))].sort((a, b) => b - a), [terms]);
  const [academicYear, setAcademicYear] = useState(selectedTerm?.academicYear ?? years[0] ?? 0);
  const yearTerms = terms.filter((term) => term.academicYear === academicYear);
  const selectedRange = filters.startDate && filters.endDate ? `_${filters.startDate}_${filters.endDate}` : "";
  const filename = `${filenamePrefix}_${selectedTerm ? `${selectedTerm.academicYear}_เทอม${selectedTerm.semester}` : "ข้อมูล"}${selectedRange || (scope === "month" && month && year ? `_${year}-${String(month).padStart(2, "0")}` : "")}.${format}`;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, busy]);

  function changeYear(nextYear: number) {
    setAcademicYear(nextYear);
    const nextTerm = terms.find((term) => term.academicYear === nextYear && term.id === termId)
      ?? terms.find((term) => term.academicYear === nextYear);
    if (nextTerm) setTermId(nextTerm.id);
  }

  async function download() {
    if (!selectedTerm || busy) return;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ kind, academicTermId: selectedTerm.id, scope, ...filters });
      if (scope === "month" && month && year) {
        params.set("month", String(month));
        params.set("year", String(year));
      }
      if (userId) params.set("userId", userId);
      const response = await fetch(`/api/admin/exports?${params.toString()}`);
      const result = await response.json();
      if (!response.ok) throw new Error("สร้างไฟล์ไม่สำเร็จ");
      const headers = result.headers as string[];
      const rows = result.rows as Array<Array<string | number>>;
      if (format === "csv") {
        const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
        const content = "\uFEFF" + [headers, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
        const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      } else {
        const XLSX = await import("xlsx");
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, ...rows]), "ข้อมูล");
        XLSX.writeFile(workbook, filename);
      }
      feedback.success("สร้างไฟล์ส่งออกแล้ว");
      setOpen(false);
    } catch {
      setError("สร้างไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง");
      feedback.error("สร้างไฟล์ไม่สำเร็จ", "กรุณาตรวจสอบตัวกรองและลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="btn btn-primary"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>{triggerLabel}</button>
    {open && <div className="term-export-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
      <section className="term-export-modal" role="dialog" aria-modal="true" aria-labelledby="term-export-title" aria-busy={busy}>
        <header className="term-export-heading">
          <div><h2 id="term-export-title">{title}</h2><p>{subtitle}</p></div>
          <button type="button" className="term-export-close" aria-label="ปิดหน้าต่าง" disabled={busy} onClick={() => setOpen(false)}>×</button>
        </header>
        <div className="term-export-fields">
          <label>ปีการศึกษา<select value={academicYear} onChange={(event) => changeYear(Number(event.target.value))}>{years.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label>ภาคเรียน<select value={termId} onChange={(event) => setTermId(event.target.value)}>{yearTerms.map((term) => <option key={term.id} value={term.id}>เทอม {term.semester}{term.isActive ? " (กำลังใช้งาน)" : ""}</option>)}</select></label>
        </div>
        <label className="term-export-period">ช่วงเวลา<select value={scope} onChange={(event) => setScope(event.target.value as "term" | "month")}><option value="term">ทั้งช่วงเทอมที่เลือก</option><option value="month" disabled={!month || !year}>เดือนที่เปิดอยู่ในหน้า</option></select></label>
        <fieldset className="term-export-format"><legend>ชนิดไฟล์</legend><div>
          <label className={format === "xlsx" ? "selected" : ""}><input type="radio" name="term-export-format" checked={format === "xlsx"} onChange={() => setFormat("xlsx")} /><span><strong>Excel</strong><small>.xlsx เปิดอ่านได้ทันที</small></span></label>
          <label className={format === "csv" ? "selected" : ""}><input type="radio" name="term-export-format" checked={format === "csv"} onChange={() => setFormat("csv")} /><span><strong>CSV</strong><small>นำเข้าระบบอื่น</small></span></label>
        </div></fieldset>
        <div className="term-export-filename">ชื่อไฟล์: {filename}</div>
        {error ? <p className="term-export-error" role="alert">{error}</p> : null}
        <footer><button type="button" className="term-export-cancel" disabled={busy} onClick={() => setOpen(false)}>ยกเลิก</button><button type="button" className="term-export-download" disabled={busy || !selectedTerm} onClick={() => void download()}>{busy ? <><LoadingSpinner size={18} hideText label="กำลังสร้างไฟล์" />กำลังสร้างไฟล์...</> : "ดาวน์โหลดไฟล์"}</button></footer>
      </section>
    </div>}
  </>;
}
