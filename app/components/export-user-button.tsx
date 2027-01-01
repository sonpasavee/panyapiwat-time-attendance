"use client";

import { useState } from "react";
import TermExportModal, { type ExportTermOption } from "./term-export-modal";

import { DownloadIcon } from "./report-helpers";
import { useFeedback } from "./feedback";
import { LoadingSpinner } from "./loading-spinner";

export type UserExportRow = {
  date: string;
  checkIn: string;
  checkOut: string;
  hours: string;
  status: string;
};

// ส่งออกรายบุคคล (.xlsx ชีตเดียว) จากข้อมูลที่โหลดไว้แล้ว
export default function ExportUserButton({
  filename,
  rows,
  terms,
  academicTermId,
  month,
  year,
  userId,
}: {
  filename: string;
  rows: UserExportRow[];
  terms?: ExportTermOption[];
  academicTermId?: string;
  month?: number;
  year?: number;
  userId?: string;
}) {
  const [busy, setBusy] = useState(false);
  const feedback = useFeedback();

  if (terms?.length) return <TermExportModal title="ส่งออกรายงานชั่วโมงรายบุคคล"
    subtitle="เลือกปีการศึกษา เทอม และช่วงข้อมูลที่ต้องการส่งออก" kind="hours"
    terms={terms} defaultTermId={academicTermId ?? terms[0].id} filenamePrefix="รายงานชั่วโมงรายบุคคล"
    month={month} year={year} userId={userId} triggerLabel="ส่งออกรายคน (.xlsx)" />;

  async function handleClick() {
    if (busy) return;
    setBusy(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet([
        ["วันที่", "เช็กอิน", "เช็กเอาท์", "ชั่วโมงรวม", "สถานะ"],
        ...rows.map((r) => [r.date, r.checkIn, r.checkOut, r.hours, r.status]),
      ]);
      XLSX.utils.book_append_sheet(wb, sheet, "รายบุคคล");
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
      className="btn min-h-[44px] font-semibold text-white"
      style={{ background: "#0e7a3d" }}
    >
      <DownloadIcon />
      {busy ? <><LoadingSpinner size={18} hideText label="กำลังสร้างไฟล์" />กำลังสร้างไฟล์…</> : "ส่งออกรายคน (.xlsx)"}
    </button>
  );
}
