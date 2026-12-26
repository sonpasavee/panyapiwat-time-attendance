import { requireAdminPage } from "@/lib/page-auth";
import { buildUserFilter, getAcademicTerms, listUsers } from "@/services/user.service";
import AcademicTermForm from "./academic-term-form";
import EnrollmentTransferForm, { type TransferStudent } from "./enrollment-transfer-form";
import TermSettings from "./term-settings";
import YearPicker from "./year-picker";
import TermsTabs from "./terms-tabs";
import { isAnnualPromotion } from "@/services/academic-term.logic";
import "./terms.css";

type SearchParams = { targetTermId?: string | string[]; sourceTermId?: string | string[] };
function first(value?: string | string[]) { return Array.isArray(value) ? value[0] : value; }
function termLabel(term: { semester: number; academicYear: number }) { return `เทอม ${term.semester}/${term.academicYear}`; }
function isEarlierTerm(a: { academicYear: number; semester: number }, b: { academicYear: number; semester: number }) {
  return a.academicYear < b.academicYear || (a.academicYear === b.academicYear && a.semester < b.semester);
}

export default async function AdminTermsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminPage();
  const [params, terms] = await Promise.all([searchParams, getAcademicTerms()]);
  const targetTerm = terms.find(term => term.id === first(params.targetTermId)) ?? terms[0];
  const sourceTerms = targetTerm ? terms.filter(term => isEarlierTerm(term, targetTerm)) : [];
  const preferredSource =
    targetTerm?.semester === 2
      ? sourceTerms.find(term => term.academicYear === targetTerm.academicYear && term.semester === 1)
      : targetTerm?.semester === 1
        ? sourceTerms.find(term => term.academicYear === targetTerm.academicYear - 1 && term.semester === 2)
        : undefined;
  const requestedSourceId = first(params.sourceTermId);
  const sourceTerm = requestedSourceId !== undefined
    ? sourceTerms.find(term => term.id === requestedSourceId)
    : preferredSource;
  const academicYear = targetTerm?.academicYear ?? terms[0]?.academicYear;
  const yearTerms = terms
    .filter(term => term.academicYear === academicYear)
    .sort((a, b) => b.semester - a.semester);
  const firstSemester = yearTerms.find(term => term.semester === 1);
  const secondSemester = yearTerms.find(term => term.semester === 2);

  let students: TransferStudent[] = [];
  let alreadyEnrolledUserIds: string[] = [];
  if (targetTerm && sourceTerm) {
    const [sourceWhere, targetWhere] = await Promise.all([
      buildUserFilter({ role: "STUDENT", academicTermId: sourceTerm.id }),
      buildUserFilter({ role: "STUDENT", academicTermId: targetTerm.id }),
    ]);
    const [sourceRoster, targetRoster] = await Promise.all([
      listUsers({ ...sourceWhere, isActive: true }, 0, 500, sourceTerm.id),
      listUsers({ ...targetWhere, isActive: true }, 0, 500, targetTerm.id),
    ]);
    students = sourceRoster.items.map(student => ({
      id: student.id, firstName: student.firstName, lastName: student.lastName,
      studentId: student.studentId, employeeCode: student.employeeCode,
      shopCode: student.shopCode, programLevel: student.programLevel,
      yearLevel: student.yearLevel, section: student.section,
    }));
    alreadyEnrolledUserIds = targetRoster.items.map(student => student.id);
  }
  const [firstSemesterRoster, secondSemesterRoster] = await Promise.all(
    [firstSemester, secondSemester].map(async term => {
      if (!term) return [];
      const where = await buildUserFilter({ role: "STUDENT", academicTermId: term.id });
      const roster = await listUsers({ ...where, isActive: true }, 0, 500, term.id);
      return roster.items.map(student => student.id);
    }),
  );
  const secondSemesterIds = new Set(secondSemesterRoster);
  const waitingForSecondSemester = firstSemesterRoster.filter(id => !secondSemesterIds.has(id)).length;
  const activeTermCount = yearTerms.filter(term => term.isActive).length;

  return <main className="terms-page">
    <header className="terms-header">
      <div>
        <h1>จัดการภาคเรียน</h1>
        <p>สร้างเทอมและจัดรายชื่อนักศึกษาของแต่ละเทอม</p>
      </div>
    </header>
    <section className="terms-stats" aria-label="สรุปภาคเรียน">
      <article className="terms-stat"><span className="terms-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span><div><span>ภาคเรียนทั้งหมด</span><strong>{yearTerms.length}</strong><small>ปีการศึกษา {academicYear ?? "—"}</small></div></article>
      <article className="terms-stat"><span className="terms-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><div><span>เปิดใช้งานอยู่</span><strong>{activeTermCount}</strong><small>{activeTermCount ? "ภาคเรียนที่เปิดใช้งาน" : "ยังไม่มีเทอมที่เปิดใช้"}</small></div></article>
      <article className="terms-stat"><span className="terms-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M17 11h6"/></svg></span><div><span>นักศึกษาในเทอม 1/{academicYear ?? "—"}</span><strong>{firstSemesterRoster.length}</strong><small>คน</small></div></article>
      <article className="terms-stat featured"><span className="terms-stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 7h14M17 3l4 4-4 4M17 17H3m4-4-4 4 4 4"/></svg></span><div><span>รอเพิ่มเข้าเทอม 2/{academicYear ?? "—"}</span><strong>{waitingForSecondSemester}</strong><small>เลือกนักศึกษาเพื่อเพิ่มเข้าเทอมปลายทาง</small></div></article>
    </section>
    <TermsTabs
      settings={
        <section className="terms-card terms-settings-card">
          <div className="terms-settings-card-heading">
            <div className="terms-existing-heading">
              <h2>ภาคเรียน</h2>
              <p className="terms-muted">กำหนดช่วงวันเพื่อคำนวณวันลา</p>
            </div>
            <div className="terms-settings-heading-actions">
              {academicYear && targetTerm ? <YearPicker
                selectedTermId={targetTerm.id}
                options={Array.from(new Set(terms.map(term => term.academicYear)))
                  .map(year => {
                    const yearTerms = terms.filter(term => term.academicYear === year);
                    const preferredTerm = yearTerms.find(term => term.semester === 2) ?? yearTerms[0];
                    return preferredTerm ? { id: preferredTerm.id, academicYear: year } : null;
                  })
                  .filter((option): option is { id: string; academicYear: number } => option !== null)}
              /> : null}
              <AcademicTermForm />
            </div>
          </div>
          {yearTerms.length > 0 ? <TermSettings terms={yearTerms.map(term => ({
              id: term.id,
              academicYear: term.academicYear,
              semester: term.semester,
              startDate: term.startDate?.toISOString().slice(0, 10) ?? null,
              endDate: term.endDate?.toISOString().slice(0, 10) ?? null,
              isActive: term.isActive,
          }))} /> : <p className="terms-muted">ยังไม่มีภาคเรียน</p>}
        </section>
      }
      enrollment={
        <section className="terms-card terms-roster terms-enrollment-panel">
          {terms.length > 0 ? <EnrollmentTransferForm
            key={`${sourceTerm?.id ?? "none"}-${targetTerm?.id ?? "none"}`}
            targetTermId={targetTerm?.id ?? ""}
            targetTermLabel={targetTerm ? termLabel(targetTerm) : ""}
            sourceTermId={sourceTerm?.id ?? ""}
            sourceTermLabel={sourceTerm ? termLabel(sourceTerm) : ""}
            isAnnualPromotion={Boolean(sourceTerm && targetTerm && isAnnualPromotion(sourceTerm, targetTerm))}
            sourceTerms={sourceTerms.map(term => ({ id: term.id, label: termLabel(term) }))}
            targetTerms={terms.map(term => ({ id: term.id, label: termLabel(term) }))}
            students={students}
            alreadyEnrolledUserIds={alreadyEnrolledUserIds}
          /> : <p className="terms-empty">ยังไม่มีภาคเรียน กรุณาสร้างภาคเรียนใหม่ก่อน</p>}
        </section>
      }
    />
  </main>;
}
