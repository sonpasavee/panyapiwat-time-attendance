"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type DailyStatus = { date: string; status: "complete" | "working" | "missed" };

function monthStart(month: number, year: number, offset = 0) {
  return new Date(Date.UTC(year, month - 1 + offset, 1));
}

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatRange(start: string, end: string) {
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  const monthFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", month: "short" });
  const dayFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", day: "numeric" });
  const yearFmt = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", year: "numeric" });
  const tail = `${monthFmt.format(endDate)} ${yearFmt.format(endDate)}`;
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${dayFmt.format(startDate)}–${dayFmt.format(endDate)} ${tail}`;
  }
  const startLabel = `${dayFmt.format(startDate)} ${monthFmt.format(startDate)}`;
  const endLabel = `${dayFmt.format(endDate)} ${monthFmt.format(endDate)}`;
  return `${startLabel} – ${endLabel} ${yearFmt.format(endDate)}`;
}

function CalendarMonth({
  date,
  startDate,
  endDate,
  termStartISO,
  termEndISO,
  statusByDate,
  onSelect,
}: {
  date: Date;
  startDate: string;
  endDate: string;
  termStartISO: string;
  termEndISO: string;
  statusByDate: Map<string, DailyStatus["status"]>;
  onSelect: (value: string) => void;
}) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const dayCount = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cellCount = Math.ceil((firstWeekday + dayCount) / 7) * 7;
  const monthTitle = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", month: "long", year: "numeric" }).format(date);
  const weekdays = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

  return (
    <section className="att-calendar-month" aria-label={monthTitle}>
      <h3>{monthTitle}</h3>
      <div className="att-calendar-grid" role="grid">
        {weekdays.map((weekday) => <span key={weekday} className="att-calendar-weekday" role="columnheader">{weekday}</span>)}
        {Array.from({ length: cellCount }, (_, index) => {
          const day = index - firstWeekday + 1;
          if (day < 1 || day > dayCount) return <span key={`blank-${index}`} aria-hidden="true" />;
          const value = isoDay(new Date(Date.UTC(year, month, day)));
          const allowed = Boolean(termStartISO && termEndISO) && value >= termStartISO && value <= termEndISO;
          const selected = value === startDate || value === endDate;
          const inRange = Boolean(startDate && endDate) && value > startDate && value < endDate;
          const status = statusByDate.get(value);
          const classes = [
            "att-calendar-day",
            selected ? "is-selected" : "",
            inRange ? "is-in-range" : "",
            status === "complete" ? "is-complete" : "",
            status === "missed" ? "is-missed" : "",
          ].filter(Boolean).join(" ");
          return <button key={value} type="button" role="gridcell" aria-label={value} aria-pressed={selected} disabled={!allowed} className={classes} onClick={() => onSelect(value)}>{day}</button>;
        })}
      </div>
    </section>
  );
}

export default function AttendancePeriodPicker({
  month,
  year,
  monthLabel,
  canGoPrevious,
  canGoNext,
  linkBase,
  termStartISO,
  termEndISO,
  dailyStatuses,
  startDate,
  endDate,
}: {
  month: number;
  year: number;
  monthLabel: string;
  canGoPrevious: boolean;
  canGoNext: boolean;
  linkBase: Record<string, string>;
  termStartISO: string;
  termEndISO: string;
  dailyStatuses: DailyStatus[];
  startDate: string;
  endDate: string;
}) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(startDate);
  const [draftEnd, setDraftEnd] = useState(endDate);
  const statusByDate = useMemo(() => new Map(dailyStatuses.map((item) => [item.date, item.status])), [dailyStatuses]);
  const prevDate = monthStart(month, year, -1);
  const nextDate = monthStart(month, year, 1);
  const rangeLabel = startDate && endDate ? formatRange(startDate, endDate) : monthLabel;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function applyRange() {
    if (!draftStart || !draftEnd) return;
    const params = new URLSearchParams(linkBase);
    params.set("startDate", draftStart);
    params.set("endDate", draftEnd);
    params.delete("date");
    params.delete("page");
    router.push(`/admin/attendance?${params.toString()}`);
    setOpen(false);
  }

  function clearRange() {
    const params = new URLSearchParams(linkBase);
    params.delete("startDate");
    params.delete("endDate");
    params.delete("date");
    params.delete("page");
    router.push(`/admin/attendance?${params.toString()}`);
    setDraftStart("");
    setDraftEnd("");
    setOpen(false);
  }

  function selectDate(value: string) {
    if (!draftStart || draftEnd) {
      setDraftStart(value);
      setDraftEnd("");
    } else if (value < draftStart) {
      setDraftStart(value);
      setDraftEnd("");
    } else {
      setDraftEnd(value);
    }
  }

  return (
    <div className="att-period-picker" ref={rootRef}>
      <nav aria-label="เปลี่ยนเดือน" className="att-monthnav">
        {canGoPrevious ? <Link href={(() => { const p = new URLSearchParams(linkBase); p.set("month", String(prevDate.getUTCMonth() + 1)); p.set("year", String(prevDate.getUTCFullYear())); p.delete("startDate"); p.delete("endDate"); p.delete("date"); p.delete("page"); return `/admin/attendance?${p}`; })()} aria-label="เดือนก่อนหน้า" onClick={() => setOpen(false)}>‹</Link> : <span aria-disabled="true" className="att-monthnav-disabled">‹</span>}
        <button type="button" aria-expanded={open} aria-haspopup="dialog" onClick={() => { setDraftStart(startDate); setDraftEnd(endDate); setOpen((value) => !value); }}>{rangeLabel}<span aria-hidden="true">⌄</span></button>
        {canGoNext ? <Link href={(() => { const p = new URLSearchParams(linkBase); p.set("month", String(nextDate.getUTCMonth() + 1)); p.set("year", String(nextDate.getUTCFullYear())); p.delete("startDate"); p.delete("endDate"); p.delete("date"); p.delete("page"); return `/admin/attendance?${p}`; })()} aria-label="เดือนถัดไป" onClick={() => setOpen(false)}>›</Link> : <span aria-disabled="true" className="att-monthnav-disabled">›</span>}
      </nav>
      {open ? <div className="att-calendar-popover" role="dialog" aria-label="เลือกช่วงวันที่">
        <div className="att-calendar-inputs">
          <label>ตั้งแต่<input className="input" type="date" value={draftStart} min={termStartISO || undefined} max={termEndISO || undefined} disabled={!termStartISO || !termEndISO} onChange={(event) => { setDraftStart(event.target.value); setDraftEnd(""); }} /></label>
          <label>ถึง<input className="input" type="date" value={draftEnd} min={draftStart || termStartISO || undefined} max={termEndISO || undefined} disabled={!termStartISO || !termEndISO} onChange={(event) => setDraftEnd(event.target.value)} /></label>
        </div>
        <div className="att-calendar-months">
          <CalendarMonth date={monthStart(month, year)} startDate={draftStart} endDate={draftEnd} termStartISO={termStartISO} termEndISO={termEndISO} statusByDate={statusByDate} onSelect={selectDate} />
          <CalendarMonth date={monthStart(month, year, 1)} startDate={draftStart} endDate={draftEnd} termStartISO={termStartISO} termEndISO={termEndISO} statusByDate={statusByDate} onSelect={selectDate} />
        </div>
        <div className="att-calendar-legend"><span data-status="complete">ครบ</span><span data-status="missed">มีคนไม่เช็กเอาท์</span></div>
        <footer className="att-calendar-actions"><button type="button" className="btn btn-outline" onClick={clearRange}>ล้างค่า</button><button type="button" className="btn btn-primary" disabled={!termStartISO || !termEndISO || !draftStart || !draftEnd} onClick={applyRange}>ใช้ช่วงวันนี้</button></footer>
      </div> : null}
    </div>
  );
}
