import { requireAdminPage } from "@/lib/page-auth";
import { buildUserFilter, getAcademicTerms, listUsers } from "@/services/user.service";
import AcademicTermForm from "./academic-term-form";
import EnrollmentTransferForm, { type TransferStudent } from "./enrollment-transfer-form";
import TermSettings from "./term-settings";
import YearPicker from "./year-picker";
import { isAnnualPromotion, proposedPromotionYearLevel } from "@/services/academic-term.logic";
import "./terms.css";

type SearchParams = { targetTermId?: string | string[]; sourceTermId?: string | string[] };
function first(value?: string | string[]) { return Array.isArray(value) ? value[0] : value; }
function termLabel(term: { semester: number; academicYear: number }) { return `เทอม ${term.semester}/${term.academicYear}`; }
function isEarlierTerm(a: { academicYear: number; semester: number }, b: { academicYear: number; semester: number }) {
  return a.academicYear < b.academicYear || (a.academicYear === b.academicYear && a.semester < b.semester);
}

async function loadActiveStudentRoster(termId: string) {
  const where = await buildUserFilter({ role: "STUDENT", academicTermId: termId });
  const firstPage = await listUsers({ ...where, isActive: true }, 0, 1, termId);
  if (firstPage.total === 0) return { items: [] as TransferStudent[], total: 0 };
  const roster = await listUsers({ ...where, isActive: true }, 0, firstPage.total, termId);
  return {
    items: roster.items.map(student => ({
      id: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      studentId: student.studentId,
      employeeCode: student.employeeCode,
      shopCode: student.shopCode,
      programLevel: student.programLevel,
      yearLevel: student.yearLevel,
      section: student.section,
    })),
    total: roster.total,
  };
}

export default async function AdminTermsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminPage();
  const [params, terms] = await Promise.all([searchParams, getAcademicTerms()]);
  const targetTerm = terms.find(term => term.id === first(params.targetTermId))
    ?? terms.find(term => term.isActive)
    ?? terms[0];
  const sourceTerms = targetTerm ? terms.filter(term => isEarlierTerm(term, targetTerm)) : [];
  const preferredSource = targetTerm?.semester === 2
    ? sourceTerms.find(term => term.academicYear === targetTerm.academicYear && term.semester === 1)
    : targetTerm?.semester === 1
      ? sourceTerms.find(term => term.academicYear === targetTerm.academicYear - 1 && term.semester === 2)
      : undefined;
  const requestedSourceId = first(params.sourceTermId);
  const sourceTerm = requestedSourceId !== undefined
    ? sourceTerms.find(term => term.id === requestedSourceId)
    : preferredSource;
  const academicYear = targetTerm?.academicYear ?? terms[0]?.academicYear ?? new Date().getFullYear() + 543;
  const yearTerms = terms
    .filter(term => term.academicYear === academicYear)
    .sort((a, b) => a.semester - b.semester);
  const activeTerm = terms.find(term => term.isActive && term.id !== targetTerm?.id);

  const studentCounts = Object.fromEntries(await Promise.all(yearTerms.map(async term => {
    const where = await buildUserFilter({ role: "STUDENT", academicTermId: term.id });
    const roster = await listUsers({ ...where, isActive: true }, 0, 1, term.id);
    return [term.id, roster.total] as const;
  })));

  let students: TransferStudent[] = [];
  let alreadyEnrolledUserIds: string[] = [];
  let alreadyEnrolledSourceCount = 0;
  let eligibleSourceCount = 0;
  if (targetTerm && sourceTerm) {
    const [sourceRoster, targetRoster] = await Promise.all([
      loadActiveStudentRoster(sourceTerm.id),
      loadActiveStudentRoster(targetTerm.id),
    ]);
    students = sourceRoster.items;
    alreadyEnrolledUserIds = targetRoster.items.map(student => student.id);
    const annualPromotion = isAnnualPromotion(sourceTerm, targetTerm);
    const eligibleSourceStudents = annualPromotion
      ? students.filter(student => proposedPromotionYearLevel(student.yearLevel ?? 0) !== null)
      : students;
    const enrolledIds = new Set(alreadyEnrolledUserIds);
    eligibleSourceCount = eligibleSourceStudents.length;
    alreadyEnrolledSourceCount = eligibleSourceStudents.filter(student => enrolledIds.has(student.id)).length;
  }

  const yearOptions = Array.from(new Map(
    terms.map(term => [term.academicYear, term]),
  ).values())
    .sort((a, b) => b.academicYear - a.academicYear)
    .map(term => ({ id: term.id, academicYear: term.academicYear }));

  return <main className="terms-page">
    <header className="terms-header">
      <h1>จัดการภาคเรียน</h1>
      <div className="terms-header-actions">
        <YearPicker selectedYear={academicYear} options={yearOptions} />
        <AcademicTermForm
          key={academicYear}
          initialAcademicYear={academicYear}
          existingTerms={terms.map(term => ({
            academicYear: term.academicYear,
            semester: term.semester,
            startDate: term.startDate?.toISOString().slice(0, 10) ?? null,
            endDate: term.endDate?.toISOString().slice(0, 10) ?? null,
          }))}
        />
      </div>
    </header>

    <section className="terms-main-card" aria-label={`ภาคเรียนปีการศึกษา ${academicYear}`}>
      {yearTerms.length > 0 ? (
        <TermSettings
          terms={yearTerms.map(term => ({
            id: term.id,
            academicYear: term.academicYear,
            semester: term.semester,
            startDate: term.startDate?.toISOString().slice(0, 10) ?? null,
            endDate: term.endDate?.toISOString().slice(0, 10) ?? null,
            isActive: term.isActive,
          }))}
          studentCounts={studentCounts}
          selectedTermId={targetTerm?.id ?? yearTerms[0].id}
          enrolledCount={alreadyEnrolledSourceCount}
          eligibleCount={eligibleSourceCount}
          activeTermLabel={activeTerm ? termLabel(activeTerm) : undefined}
          enrollment={targetTerm && sourceTerm ? <EnrollmentTransferForm
            key={`${sourceTerm.id}-${targetTerm.id}`}
            targetTermId={targetTerm.id}
            targetTermLabel={termLabel(targetTerm)}
            sourceTermId={sourceTerm.id}
            sourceTermLabel={termLabel(sourceTerm)}
            isAnnualPromotion={isAnnualPromotion(sourceTerm, targetTerm)}
            sourceTerms={sourceTerms.map(term => ({ id: term.id, label: termLabel(term) }))}
            targetTerms={terms.map(term => ({ id: term.id, label: termLabel(term) }))}
            students={students}
            alreadyEnrolledUserIds={alreadyEnrolledUserIds}
          /> : null}
        />
      ) : <p className="terms-empty">ยังไม่มีภาคเรียนในปีการศึกษานี้ กด “สร้างภาคเรียนใหม่” เพื่อเริ่มต้น</p>}
    </section>
  </main>;
}
