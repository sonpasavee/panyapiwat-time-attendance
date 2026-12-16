"use client";

import { useState } from "react";
import TermExportModal, { type ExportKind, type ExportTermOption } from "./term-export-modal";

export type CsvRow = { name: string; shop: string; checkIn: string; checkOut: string; status: string };

type ExportScopeProps = {
  exportKind?: ExportKind;
  termOptions?: ExportTermOption[];
  academicTermId?: string;
  month?: number;
  year?: number;
  title?: string;
  subtitle?: string;
  filenamePrefix?: string;
  filters?: Record<string, string>;
  userId?: string;
  triggerLabel?: string;
};

type ClientExportProps = ExportScopeProps & {
  filename: string;
  headers: string[];
  rows: string[][];
  href?: never;
};
type ModalExportProps = ExportScopeProps & {
  exportKind: ExportKind;
  termOptions: ExportTermOption[];
  href?: never;
  filename?: never;
  headers?: never;
  rows?: never;
};
type ServerExportProps = ExportScopeProps & {
  href: string;
  filename?: never;
  headers?: never;
  rows?: never;
};

const icon = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>;

export default function ExportCsvButton(props: ClientExportProps | ModalExportProps | ServerExportProps) {
  const [busy, setBusy] = useState(false);
  if (props.exportKind && props.termOptions?.length) {
    return <TermExportModal title={props.title ?? "ส่งออกข้อมูล"} subtitle={props.subtitle ?? "เลือกปีการศึกษาและเทอมของข้อมูลที่ต้องการส่งออก"}
      kind={props.exportKind} terms={props.termOptions} defaultTermId={props.academicTermId ?? props.termOptions[0].id}
      filenamePrefix={props.filenamePrefix ?? props.title ?? "ส่งออกข้อมูล"} month={props.month} year={props.year}
      filters={props.filters} userId={props.userId} triggerLabel={props.triggerLabel ?? props.title ?? "ส่งออกข้อมูล"} />;
  }
  if ("href" in props && props.href) return <a href={props.href} className="btn btn-primary">{icon}ส่งออก CSV</a>;
  if (!("rows" in props) || !props.rows || !props.headers || !props.filename) return null;
  const { rows, headers, filename } = props;
  function download() {
    setBusy(true);
    try {
      const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
      const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
    } finally { setBusy(false); }
  }
  return <button type="button" onClick={download} disabled={busy} className="btn btn-primary">{icon}{busy ? "กำลังส่งออก…" : "ส่งออก CSV"}</button>;
}
