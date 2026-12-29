"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { proposedPromotionYearLevel } from "@/services/academic-term.logic";
import { useFeedback } from "../../components/feedback";
import { LoadingSpinner } from "../../components/loading-spinner";

export type TransferStudent = {
  id: string;
  firstName: string;
  lastName: string;
  studentId: string | null;
  employeeCode: string | null;
  shopCode: string | null;
  programLevel: string | null;
  yearLevel: number | null;
  section: string | null;
};

type TermOption = { id: string; label: string };
type Props = {
  targetTermId: string;
  targetTermLabel: string;
  sourceTermId: string;
  sourceTermLabel: string;
  isAnnualPromotion: boolean;
  sourceTerms: TermOption[];
  targetTerms: TermOption[];
  students: TransferStudent[];
  alreadyEnrolledUserIds: string[];
};

export default function EnrollmentTransferForm({
  targetTermId, targetTermLabel, sourceTermId, sourceTermLabel,
  isAnnualPromotion,
  sourceTerms, targetTerms, students, alreadyEnrolledUserIds,
}: Props) {
  const router = useRouter();
  const feedback = useFeedback();
  const [isTermPending, startTermTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ทั้งหมด");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [targetYearLevels, setTargetYearLevels] = useState<Record<string, number>>(
    () => Object.fromEntries(students.map(student => {
      const suggestedYear = isAnnualPromotion
        ? proposedPromotionYearLevel(student.yearLevel ?? 0)
        : student.yearLevel;
      return [student.id, suggestedYear ?? 1];
    })),
  );
  const [targetSections, setTargetSections] = useState<Record<string, string>>(
    () => Object.fromEntries(students.map(student => [student.id, student.section ?? ""])),
  );
  const alreadyEnrolled = useMemo(() => new Set(alreadyEnrolledUserIds), [alreadyEnrolledUserIds]);
  const availableStudents = students.filter(student => !alreadyEnrolled.has(student.id));
  const branchOptions = Array.from(new Set(availableStudents.map(student => student.shopCode).filter((value): value is string => Boolean(value)))).sort();
  const filters = ["ทั้งหมด", ...branchOptions];
  function canTransferStudent(student: TransferStudent) {
    return !isAnnualPromotion || proposedPromotionYearLevel(student.yearLevel ?? 0) !== null;
  }
  function targetYearLevel(student: TransferStudent) {
    return targetYearLevels[student.id] ?? (
      isAnnualPromotion
        ? proposedPromotionYearLevel(student.yearLevel ?? 0)
        : student.yearLevel
    ) ?? 1;
  }
  function targetSection(student: TransferStudent) {
    return targetSections[student.id] ?? student.section ?? "";
  }
  const filteredStudents = availableStudents.filter(student => {
    const searchable = `${student.firstName} ${student.lastName} ${student.studentId ?? ""} ${student.employeeCode ?? ""} ${student.shopCode ?? ""} ${student.programLevel ?? ""}`.toLocaleLowerCase();
    return searchable.includes(query.toLocaleLowerCase()) && (filter === "ทั้งหมด" || student.shopCode === filter);
  });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStudents = filteredStudents.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectablePageStudents = pageStudents.filter(canTransferStudent);
  const selectableFilteredStudents = filteredStudents.filter(canTransferStudent);
  const isCurrentPageSelected = selectablePageStudents.length > 0 && selectablePageStudents.every(student => selectedIds.has(student.id));
  const selectedStudents = availableStudents.filter(student => selectedIds.has(student.id));
  const promotionGroups = selectedStudents.reduce((groups, student) => {
    const label = `${student.programLevel ?? "ระดับ"} ${student.yearLevel ?? "?"} → ปี ${targetYearLevel(student)}`;
    groups.set(label, (groups.get(label) ?? 0) + 1);
    return groups;
  }, new Map<string, number>());
  const nonPromotableCount = availableStudents.filter(student => !canTransferStudent(student)).length;

  function toggleStudent(id: string) {
    setSelectedIds(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function selectVisible() {
    setSelectedIds(current => {
      const next = new Set(current);
      selectableFilteredStudents.forEach(student => next.add(student.id));
      return next;
    });
  }
  function changeSourceTerm(id: string) {
    startTermTransition(() => router.push(
      `/admin/terms?targetTermId=${encodeURIComponent(targetTermId)}&sourceTermId=${encodeURIComponent(id)}`,
    ));
  }
  function changeTargetTerm(id: string) {
    startTermTransition(() => router.push(`/admin/terms?targetTermId=${encodeURIComponent(id)}`));
  }
  async function submitTransfer() {
    if (selectedIds.size === 0 || isSubmitting || !targetTermId || !sourceTermId) return;
    if (
      isAnnualPromotion &&
      students.some(student =>
        selectedIds.has(student.id) && !targetSection(student).trim()
      )
    ) {
      setError("กรุณาระบุห้องปลายทางของนักศึกษาที่เลือก");
      return;
    }
    setError(""); setMessage(""); setIsSubmitting(true);
    try {
      const response = await fetch(`/api/admin/academic-terms/${targetTermId}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceAcademicTermId: sourceTermId,
          userIds: [...selectedIds],
          ...(isAnnualPromotion ? {
            studentOverrides: students
              .filter(student => selectedIds.has(student.id))
              .map(student => ({
                userId: student.id,
                yearLevel: targetYearLevel(student),
                section: targetSection(student).trim(),
              })),
          } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        feedback.error("เพิ่มนักศึกษาไม่สำเร็จ", "กรุณาตรวจสอบรายชื่อและลองอีกครั้ง");
        setIsConfirmOpen(false);
        return;
      }
      feedback.success(`เพิ่มนักศึกษา ${result.createdCount} คนแล้ว`, result.skippedCount ? `ข้าม ${result.skippedCount} คนที่มีในเทอมแล้ว` : undefined);
      setMessage("");
      setSelectedIds(new Set());
      setIsConfirmOpen(false);
      setIsPickerOpen(false);
      router.refresh();
    } catch {
      feedback.error("เพิ่มนักศึกษาไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
      setIsConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedIds.size === 0 || isSubmitting || !targetTermId || !sourceTermId) return;
    if (
      isAnnualPromotion &&
      students.some(student =>
        selectedIds.has(student.id) && !targetSection(student).trim()
      )
    ) {
      setError("กรุณาระบุห้องปลายทางของนักศึกษาที่เลือก");
      return;
    }
    if (isAnnualPromotion) {
      setError("");
      setIsConfirmOpen(true);
      return;
    }
    await submitTransfer();
  }

  return <>
    <div className="terms-enrollment-entry">
      <button type="button" className="terms-primary" disabled={!sourceTermId || isTermPending}
        onClick={() => setIsPickerOpen(true)}>เลือกนักศึกษาเข้าเทอม</button>
      {message ? <p role="status" className="terms-success">{message}</p> : null}
      {!sourceTermId ? <small>ไม่มีภาคเรียนก่อนหน้าให้เลือกนักศึกษา</small> : null}
    </div>
    {isPickerOpen ? <div className="terms-modal-backdrop terms-enrollment-backdrop" role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) setIsPickerOpen(false);
      }}>
    <section className="terms-enrollment-dialog" role="dialog" aria-modal="true"
      aria-labelledby="terms-enrollment-title" tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isSubmitting) setIsPickerOpen(false);
      }}>
    <button type="button" className="terms-enrollment-close" aria-label="ปิดหน้าต่างเลือกนักศึกษา"
      disabled={isSubmitting} onClick={() => setIsPickerOpen(false)}>×</button>
    <div className="terms-roster-head">
      <div className="terms-roster-heading">
        <div>
          <h2 id="terms-enrollment-title">เลือกนักศึกษาเข้าเทอม</h2>
          <p>
            {isAnnualPromotion
              ? "เลื่อนชั้นเมื่อขึ้นปีการศึกษาใหม่: ระบบเสนอปีถัดไปให้ปี 1–2 และไม่นำปี 3 ไปเทอมใหม่ นักศึกษาเข้าใหม่ปี 1 ให้นำเข้ารายชื่อแยก"
              : "เลือกนักศึกษาจากเทอมก่อน แล้วเพิ่มเข้ามายังเทอมปลายทางได้ในครั้งเดียว"}
          </p>
        </div>
        {isTermPending ? <span className="terms-picker-loading"><LoadingSpinner size={14} hideText label="กำลังโหลดข้อมูล..." />กำลังโหลดข้อมูล...</span> : null}
      </div>
      <div className="terms-term-picker-wrap" aria-busy={isTermPending}>
      <div className="terms-term-pickers">
        <div>
          <label className="terms-picker-label" htmlFor="source-term-picker">จากเทอม</label>
          <select id="source-term-picker" className="terms-term-select" key={sourceTermId} defaultValue={sourceTermId}
            onChange={event => changeSourceTerm(event.target.value)} disabled={sourceTerms.length === 0 || isTermPending}>
            {sourceTerms.length === 0 ? <option value="">ไม่มีเทอมก่อนหน้า</option> : null}
            {sourceTerms.map(term => <option key={term.id} value={term.id}>{term.label}</option>)}
          </select>
        </div>
        <span className="terms-arrow" aria-hidden="true">↔</span>
        <div>
          <label className="terms-picker-label" htmlFor="target-term-picker">ไปยังเทอม</label>
          <select id="target-term-picker" className="terms-term-select" key={targetTermId} defaultValue={targetTermId}
            onChange={event => changeTargetTerm(event.target.value)} disabled={isTermPending}>
            {targetTerms.map(term => <option key={term.id} value={term.id}>{term.label}</option>)}
          </select>
        </div>
      </div>
      </div>
    </div>
    <form onSubmit={handleSubmit} className="terms-transfer-form">
      <div className="terms-toolbar">
        <label className="terms-search"><span aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg></span>
          <input aria-label="ค้นหาชื่อ รหัสนักศึกษา หรือสาขา" placeholder="ค้นหาชื่อ รหัสนักศึกษา หรือสาขา"
            value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>
        {branchOptions.length > 0 ? <div className="terms-filters" aria-label="กรองตามสาขา">
          {filters.map(value => <button type="button" key={value} onClick={() => { setFilter(value); setPage(1); }}
            className={filter === value ? "terms-filter active" : "terms-filter"}>
            {value === "ทั้งหมด" ? "ทุกสาขา" : value}<small>{value === "ทั้งหมด" ? availableStudents.length : availableStudents.filter(student => student.shopCode === value).length}</small>
          </button>)}
        </div> : null}
      </div>
      <div className="terms-selection-line"><span>เลือกแล้ว {selectedStudents.length} คน · พบที่เพิ่มได้ {selectableFilteredStudents.length} คน</span>
        <div><button type="button" onClick={selectVisible}>เลือกทั้งหมด</button>
          <button type="button" onClick={() => setSelectedIds(new Set())}>ล้างที่เลือก</button></div>
      </div>
      {error && <p role="alert" className="terms-alert">{error}</p>}
      {message && <p role="status" className="terms-success">{message}</p>}
      <div className="terms-table-wrap"><table className={isAnnualPromotion ? "terms-table terms-table-promotion" : "terms-table"}>
        <thead><tr><th><input aria-label="เลือกนักศึกษาที่เพิ่มได้ในหน้านี้" type="checkbox"
          checked={isCurrentPageSelected}
          disabled={isSubmitting || selectablePageStudents.length === 0}
          onChange={event => {
            if (event.target.checked) {
              setSelectedIds(current => new Set([...current, ...selectablePageStudents.map(student => student.id)]));
            } else {
              setSelectedIds(current => {
                const next = new Set(current);
                selectablePageStudents.forEach(student => next.delete(student.id));
                return next;
              });
            }
          }} /></th>
          <th>นักศึกษา</th><th>สาขา</th><th>ระดับชั้นเดิม</th>
          <th>{isAnnualPromotion ? "ผลเลื่อนชั้น (แก้ไขได้)" : "ระดับชั้นปลายทาง"}</th><th>สถานะ</th></tr></thead>
        <tbody>{pageStudents.map((student, index) => {
          const canTransfer = canTransferStudent(student);
          return <tr key={student.id} className={selectedIds.has(student.id) ? "selected" : ""}>
          <td><input aria-label={`เลือก ${student.firstName} ${student.lastName}`} type="checkbox"
            checked={selectedIds.has(student.id)} disabled={isSubmitting || !canTransfer} onChange={() => toggleStudent(student.id)} /></td>
          <td><div className="terms-student"><span className={`terms-avatar color-${index % 5}`}>{student.firstName.slice(0, 1)}</span>
            <span><strong>{student.firstName} {student.lastName}</strong><small>รหัส {student.studentId ?? student.employeeCode ?? "ไม่ระบุ"}</small></span></div></td>
          <td>{student.shopCode ?? "—"}</td>
          <td><span className="terms-grade">{[student.programLevel, student.yearLevel, student.section].filter(Boolean).join(" ") || "—"}</span></td>
          <td>
            {isAnnualPromotion && canTransfer ? (
              <div className="terms-promotion-fields">
                <label htmlFor={`promotion-year-${student.id}`}>ปี
                  <select id={`promotion-year-${student.id}`} value={targetYearLevel(student)}
                    disabled={isSubmitting}
                    onChange={event => setTargetYearLevels(current => ({
                      ...current,
                      [student.id]: Number(event.target.value),
                    }))}>
                    {[1, 2, 3].map(year => <option key={year} value={year}>ปี {year}</option>)}
                  </select>
                </label>
                <label htmlFor={`promotion-section-${student.id}`}>ห้อง
                  <input id={`promotion-section-${student.id}`} value={targetSection(student)}
                    maxLength={40} disabled={isSubmitting}
                    onChange={event => setTargetSections(current => ({
                      ...current,
                      [student.id]: event.target.value,
                    }))} />
                </label>
              </div>
            ) : isAnnualPromotion ? (
              <span>{student.yearLevel === 3 ? "ไม่ย้าย (ปี 3)" : "ตรวจสอบระดับชั้น"}</span>
            ) : <span>คงเดิม</span>}
          </td>
          <td><span className="terms-badge">
            {isAnnualPromotion && !canTransfer
              ? student.yearLevel === 3 ? "ไม่ลงทะเบียนต่อ" : "ข้อมูลไม่ครบ"
              : selectedIds.has(student.id) ? "จะเพิ่ม" : "พร้อมเพิ่ม"}
          </span></td>
        </tr>;
        })}
        {pageStudents.length === 0 && <tr><td colSpan={6} className="terms-empty">
          <div className="terms-empty-state">
            <svg aria-hidden="true" viewBox="0 0 48 48" fill="none">
              <circle cx="19" cy="15" r="6" stroke="currentColor" strokeWidth="2.2" />
              <path d="M7 39v-3a12 12 0 0 1 24 0v3H7Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M31 10a6 6 0 0 1 0 11m4 6a11 11 0 0 1 6 10v2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
            <strong>{availableStudents.length ? "ไม่พบรายชื่อที่ตรงกับเงื่อนไข" : "ยังไม่มีรายชื่อที่เพิ่มได้"}</strong>
            <span>{availableStudents.length ? "ลองปรับคำค้นหาหรือตัวกรอง" : "เทอมต้นทางยังไม่มีนักศึกษาให้เลือก"}</span>
          </div>
        </td></tr>}</tbody>
      </table></div>
      <div className="terms-pagination">
        <span>แสดง {filteredStudents.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredStudents.length)} จาก {filteredStudents.length} คน</span>
        <div>
          <button type="button" disabled={currentPage <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>ก่อนหน้า</button>
          <span>หน้า {currentPage} / {pageCount}</span>
          <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>ถัดไป</button>
        </div>
      </div>
      <footer className="terms-transfer-footer"><button type="button" className="terms-confirm-cancel"
        disabled={isSubmitting} onClick={() => setIsPickerOpen(false)}>ยกเลิก</button>
        <div><strong>จะเพิ่มนักศึกษา {selectedStudents.length} คน เข้า {targetTermLabel}</strong>
        <small>{isAnnualPromotion
          ? `เสนอเลื่อนชั้น +1 จาก ${sourceTermLabel}; แก้ปี/ห้องรายคนได้ก่อนยืนยัน`
          : `คัดลอกสาขา ระดับชั้น และห้องจาก ${sourceTermLabel}`}</small></div>
        <button type="submit" className="terms-primary" disabled={isSubmitting || selectedStudents.length === 0}>
          {isSubmitting ? <><LoadingSpinner size={18} hideText label="กำลังเพิ่มนักศึกษา" />กำลังเพิ่ม...</> : `เพิ่ม ${selectedStudents.length} คนเข้าเทอม`}</button></footer>
    </form>
    </section>
    </div> : null}
    {isConfirmOpen ? (
      <div
        className="terms-modal-backdrop"
        role="presentation"
        onClick={(event) => {
          if (event.target === event.currentTarget && !isSubmitting) setIsConfirmOpen(false);
        }}
      >
        <section
          className="terms-confirm-modal"
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-labelledby="terms-confirm-title"
          aria-describedby="terms-confirm-description"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isSubmitting) setIsConfirmOpen(false);
          }}
        >
          <header className="terms-confirm-heading">
            <span className="terms-confirm-icon" aria-hidden="true">
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="8" r="3.2" />
                <path d="M3.5 19c0-3 2.4-5 5.5-5 1.4 0 2.6.4 3.6 1.1M17 8v6m-3-3h6" />
              </svg>
            </span>
            <div>
              <h2 id="terms-confirm-title">เพิ่มนักศึกษาเข้า{targetTermLabel}</h2>
              <p id="terms-confirm-description">
                ตรวจสอบสรุปด้านล่างก่อนยืนยัน ระบบจะเพิ่มตามชั้นและห้องที่แสดงในตาราง
              </p>
            </div>
          </header>
          <div className="terms-confirm-route">
            <div><small>จากเทอม</small><strong>{sourceTermLabel}</strong></div>
            <span className="terms-confirm-arrow" aria-hidden="true">→</span>
            <div><small>ไปยังเทอม</small><strong>{targetTermLabel}</strong></div>
            <div className="terms-confirm-total"><strong>{selectedStudents.length}</strong><small>คน</small></div>
          </div>
          <div className="terms-confirm-breakdown">
            {[...promotionGroups.entries()].map(([label, count]) => (
              <div key={label}><span>{label}</span><strong>{count} คน</strong></div>
            ))}
            {nonPromotableCount > 0 ? (
              <div className="muted"><span>ไม่ได้เลื่อน (ปี 3 / ข้อมูลไม่ครบ)</span><span>{nonPromotableCount} คน</span></div>
            ) : null}
          </div>
          <p className="terms-confirm-note">แก้ปีและห้องรายคนได้ในตารางก่อนกดยืนยัน</p>
          <footer className="terms-confirm-actions">
            <button type="button" className="terms-confirm-cancel" autoFocus disabled={isSubmitting}
              onClick={() => setIsConfirmOpen(false)}>ยกเลิก</button>
            <button type="button" className="terms-primary" disabled={isSubmitting}
              onClick={() => void submitTransfer()}>
              {isSubmitting ? <><LoadingSpinner size={18} hideText label="กำลังเพิ่มนักศึกษา" />กำลังเพิ่ม...</> : `ยืนยันเพิ่ม ${selectedStudents.length} คน`}
            </button>
          </footer>
        </section>
      </div>
    ) : null}
  </>;
}
