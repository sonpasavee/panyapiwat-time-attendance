"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";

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
  sourceTerms: TermOption[];
  targetTerms: TermOption[];
  students: TransferStudent[];
  alreadyEnrolledUserIds: string[];
};

export default function EnrollmentTransferForm({
  targetTermId, targetTermLabel, sourceTermId, sourceTermLabel,
  sourceTerms, targetTerms, students, alreadyEnrolledUserIds,
}: Props) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ทั้งหมด");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const alreadyEnrolled = useMemo(() => new Set(alreadyEnrolledUserIds), [alreadyEnrolledUserIds]);
  const availableStudents = students.filter(student => !alreadyEnrolled.has(student.id));
  const filters = ["ทั้งหมด", ...Array.from(new Set(availableStudents.map(student => student.programLevel).filter((value): value is string => Boolean(value))))];
  const visibleStudents = availableStudents.filter(student => {
    const searchable = `${student.firstName} ${student.lastName} ${student.studentId ?? student.employeeCode ?? ""} ${student.shopCode ?? ""}`.toLocaleLowerCase();
    return searchable.includes(query.toLocaleLowerCase()) && (filter === "ทั้งหมด" || student.programLevel === filter);
  });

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
      visibleStudents.forEach(student => next.add(student.id));
      return next;
    });
  }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedIds.size === 0 || isSubmitting || !targetTermId || !sourceTermId) return;
    setError(""); setMessage(""); setIsSubmitting(true);
    try {
      const response = await fetch(`/api/admin/academic-terms/${targetTermId}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceAcademicTermId: sourceTermId, userIds: [...selectedIds] }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message ?? "เพิ่มรายชื่อนักศึกษาไม่สำเร็จ"); return; }
      setMessage(`เพิ่ม ${result.createdCount} คน ข้าม ${result.skippedCount} คน`);
      setSelectedIds(new Set());
      router.refresh();
    } catch {
      setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  }

  return <>
    <div className="terms-roster-head">
      <h2>จัดรายชื่อนักศึกษาเข้าเทอมใหม่</h2>
      <p>เลือกนักศึกษาจากเทอมก่อน แล้วเพิ่มเข้ามายังเทอมปลายทางได้ในครั้งเดียว</p>
      <div className="terms-term-pickers">
        <div>
          <span className="terms-picker-label">จากเทอม (ต้นทาง)</span>
          <div className="terms-pills">
            {sourceTerms.map(term => <a key={term.id} className={term.id === sourceTermId ? "terms-pill active" : "terms-pill"}
              href={`?targetTermId=${encodeURIComponent(targetTermId)}&sourceTermId=${encodeURIComponent(term.id)}`}>{term.label}</a>)}
            {sourceTerms.length === 0 && <span className="terms-muted">ไม่มีเทอมก่อนหน้า</span>}
          </div>
        </div>
        <span className="terms-arrow" aria-hidden="true">↔</span>
        <div>
          <span className="terms-picker-label">ไปยังเทอม (ปลายทาง)</span>
          <div className="terms-pills">{targetTerms.map(term => <a key={term.id}
            className={term.id === targetTermId ? "terms-pill active" : "terms-pill"}
            href={`?targetTermId=${encodeURIComponent(term.id)}`}>{term.label}</a>)}</div>
        </div>
      </div>
    </div>
    <form onSubmit={handleSubmit} className="terms-transfer-form">
      <div className="terms-toolbar">
        <label className="terms-search"><span aria-hidden="true">⌕</span>
          <input aria-label="ค้นหาชื่อ รหัสนักศึกษา หรือสาขา" placeholder="ค้นหาชื่อ รหัสนักศึกษา หรือสาขา"
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="terms-filters" aria-label="กรองตามระดับชั้น">
          {filters.map(value => <button type="button" key={value} onClick={() => setFilter(value)}
            className={filter === value ? "terms-filter active" : "terms-filter"}>
            {value}<small>{value === "ทั้งหมด" ? availableStudents.length : availableStudents.filter(student => student.programLevel === value).length}</small>
          </button>)}
        </div>
      </div>
      <div className="terms-selection-line"><span>เลือกแล้ว {selectedIds.size} จาก {availableStudents.length} คนที่เพิ่มได้</span>
        <div><button type="button" onClick={selectVisible}>เลือกที่แสดง</button>
          <button type="button" onClick={() => setSelectedIds(new Set())}>ล้างที่เลือก</button></div>
      </div>
      {error && <p role="alert" className="terms-alert">{error}</p>}
      {message && <p role="status" className="terms-success">{message}</p>}
      <div className="terms-table-wrap"><table className="terms-table">
        <thead><tr><th><input aria-label="เลือกนักศึกษาที่แสดงทั้งหมด" type="checkbox"
          checked={visibleStudents.length > 0 && visibleStudents.every(student => selectedIds.has(student.id))}
          onChange={event => event.target.checked ? selectVisible() : setSelectedIds(new Set())} /></th>
          <th>นักศึกษา</th><th>สาขา</th><th>ระดับชั้น</th><th>สถานะ</th></tr></thead>
        <tbody>{visibleStudents.map((student, index) => <tr key={student.id} className={selectedIds.has(student.id) ? "selected" : ""}>
          <td><input aria-label={`เลือก ${student.firstName} ${student.lastName}`} type="checkbox"
            checked={selectedIds.has(student.id)} disabled={isSubmitting} onChange={() => toggleStudent(student.id)} /></td>
          <td><div className="terms-student"><span className={`terms-avatar color-${index % 5}`}>{student.firstName.slice(0, 1)}</span>
            <span><strong>{student.firstName} {student.lastName}</strong><small>รหัส {student.studentId ?? student.employeeCode ?? "ไม่ระบุ"}</small></span></div></td>
          <td>{student.shopCode ?? "—"}</td>
          <td><span className="terms-grade">{[student.programLevel, student.yearLevel, student.section].filter(Boolean).join(" ") || "—"}</span></td>
          <td><span className="terms-badge">{selectedIds.has(student.id) ? "จะเพิ่ม" : "พร้อมเพิ่ม"}</span></td>
        </tr>)}
        {visibleStudents.length === 0 && <tr><td colSpan={5} className="terms-empty">{availableStudents.length ? "ไม่พบนักศึกษาตามเงื่อนไข" : "ไม่มีรายชื่อที่เพิ่มได้ในเทอมต้นทาง"}</td></tr>}</tbody>
      </table></div>
      <footer className="terms-transfer-footer"><div><strong>จะเพิ่มนักศึกษา {selectedIds.size} คน เข้า {targetTermLabel}</strong>
        <small>คัดลอกสาขา ระดับชั้น และห้องจาก {sourceTermLabel}</small></div>
        <button type="submit" className="terms-primary" disabled={isSubmitting || selectedIds.size === 0}>
          {isSubmitting ? "กำลังเพิ่ม..." : `เพิ่มเข้าเทอม (${selectedIds.size}) →`}</button></footer>
    </form>
  </>;
}
