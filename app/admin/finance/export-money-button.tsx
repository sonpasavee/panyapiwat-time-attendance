"use client";

import { useState } from "react";
import TermExportModal, { type ExportTermOption } from "../../components/term-export-modal";
import { useFeedback } from "../../components/feedback";
import { LoadingSpinner } from "../../components/loading-spinner";

// ใช้ modal ส่งออกตามเทอม; fallback รองรับชุดข้อมูลที่หน้าเดิมส่งมา
export default function ExportMoneyButton({
  filename,
  headers,
  rows,
  label = "ส่งออก Excel (.xlsx)",
  termOptions,
  academicTermId,
  month,
  year,
  userId,
  filters,
}: {
  filename: string;
  headers: string[];
  rows: (string | number)[][];
  label?: string;
  termOptions?: ExportTermOption[];
  academicTermId?: string;
  month?: number;
  year?: number;
  userId?: string;
  filters?: Record<string, string>;
}) {
  const [busy, setBusy] = useState(false);
  const feedback = useFeedback();

  if (termOptions?.length) {
    return <TermExportModal title={userId ? "ส่งออกการเงินรายบุคคล" : "ส่งออกการเงิน"}
      subtitle="เลือกปีการศึกษา เทอม และช่วงข้อมูลที่ต้องการส่งออก" kind="finance"
      terms={termOptions} defaultTermId={academicTermId ?? termOptions[0].id}
      filenamePrefix={userId ? "การเงินรายบุคคล" : "การเงิน"} month={month} year={year}
      userId={userId} filters={filters} triggerLabel={label} />;
  }

  async function handleClick() {
    setBusy(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet([headers, ...rows]),
        "sheet1",
      );
      XLSX.writeFile(wb, filename);
      feedback.success("สร้างไฟล์ส่งออกแล้ว");
    } catch {
      feedback.error("สร้างไฟล์ส่งออกไม่สำเร็จ", "กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="btn min-h-[44px]"
      style={{ background: "#15803d", color: "#fff" }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>
      {busy ? <><LoadingSpinner size={18} hideText label="กำลังส่งออกไฟล์" />กำลังส่งออก…</> : label}
    </button>
  );
}
