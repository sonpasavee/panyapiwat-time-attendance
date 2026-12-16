"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

type YearOption = { id: string; academicYear: number };

export default function YearPicker({
  options,
  selectedTermId,
}: {
  options: YearOption[];
  selectedTermId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function selectTerm(nextId: string) {
    startTransition(() => {
      router.push(`/admin/terms?targetTermId=${encodeURIComponent(nextId)}`);
    });
  }

  return (
    <div className="terms-year-control" aria-busy={isPending}>
      <label className="terms-year-label">
        <span>ปีการศึกษา</span>
        <select
          key={selectedTermId}
          aria-label="เลือกปีการศึกษา"
          defaultValue={selectedTermId}
          disabled={isPending}
          onChange={(event) => selectTerm(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.academicYear} value={option.id}>
              {option.academicYear}
            </option>
          ))}
        </select>
        <span className="terms-year-chevron" aria-hidden="true">⌄</span>
      </label>
      {isPending ? <span className="terms-year-loading" role="status" aria-live="polite"><i aria-hidden="true" />กำลังโหลดข้อมูล...</span> : null}
    </div>
  );
}
