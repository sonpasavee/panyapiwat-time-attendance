import { requireAdminPage } from "@/lib/page-auth";
import { buildUserFilter, getAcademicTerms, listUsers } from "@/services/user.service";
import AcademicTermForm from "./academic-term-form";
import EnrollmentTransferForm, { type TransferStudent } from "./enrollment-transfer-form";
import "./terms.css";

export const instant = false;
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
  const preferredSource = targetTerm?.semester === 2
    ? sourceTerms.find(term => term.academicYear === targetTerm.academicYear && term.semester === 1)
    : undefined;
  const requestedSourceId = first(params.sourceTermId);
  const sourceTerm = requestedSourceId !== undefined
    ? sourceTerms.find(term => term.id === requestedSourceId)
    : preferredSource;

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

  return <main className="terms-page">
    <header className="terms-header">
      <h1>จัดการภาคเรียน</h1>
      <p>สร้างเทอมและจัดรายชื่อนักศึกษาของแต่ละเทอม</p>
    </header>
    <div className="terms-layout">
      <section className="terms-card terms-roster">
        {terms.length > 0 ? <EnrollmentTransferForm
          key={`${sourceTerm?.id ?? "none"}-${targetTerm?.id ?? "none"}`}
          targetTermId={targetTerm?.id ?? ""}
          targetTermLabel={targetTerm ? termLabel(targetTerm) : ""}
          sourceTermId={sourceTerm?.id ?? ""}
          sourceTermLabel={sourceTerm ? termLabel(sourceTerm) : ""}
          sourceTerms={sourceTerms.map(term => ({ id: term.id, label: termLabel(term) }))}
          targetTerms={terms.map(term => ({ id: term.id, label: termLabel(term) }))}
          students={students}
          alreadyEnrolledUserIds={alreadyEnrolledUserIds}
        /> : <p className="terms-empty">ยังไม่มีภาคเรียน กรุณาสร้างภาคเรียนใหม่ก่อน</p>}
      </section>
      <aside className="terms-sidebar">
        <section className="terms-card terms-create">
          <h2>สร้างภาคเรียนใหม่</h2>
          <p className="terms-muted">เพิ่มเทอมใหม่เข้าสู่ระบบจัดรายชื่อ</p>
          <AcademicTermForm />
        </section>
        <section className="terms-card terms-existing">
          <h2>ภาคเรียนที่มีอยู่</h2>
          {terms.length > 0 ? <ul>{terms.map(term => <li key={term.id}>
            <span className="terms-calendar" aria-hidden="true">▦</span>
            <strong>{termLabel(term)}</strong>
            <span className="terms-badge">{term.semester === 1 ? "ต้นเทอม" : "ปลายเทอม"}</span>
          </li>)}</ul> : <p className="terms-muted">ยังไม่มีภาคเรียน</p>}
        </section>
      </aside>
    </div>
  </main>;
}
