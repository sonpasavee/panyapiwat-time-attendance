"use client";

type TermOption = { id: string; label: string };

export default function StudentTermPicker({
  terms,
  selectedTermId,
  month,
  year,
}: {
  terms: TermOption[];
  selectedTermId: string;
  month: number;
  year: number;
}) {
  return (
    <form action="/student" method="get" className="student-term-picker">
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="year" value={year} />
      <select
        name="termId"
        aria-label="เลือกภาคเรียน"
        defaultValue={selectedTermId}
        onChange={(event) => {
          document.cookie = `studentAcademicTermId=${event.currentTarget.value}; Path=/student; Max-Age=31536000; SameSite=Lax`;
          event.currentTarget.form?.requestSubmit();
        }}
      >
        {terms.map((term) => (
          <option key={term.id} value={term.id}>{term.label}</option>
        ))}
      </select>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </form>
  );
}
