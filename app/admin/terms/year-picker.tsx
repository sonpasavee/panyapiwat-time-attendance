"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LoadingSpinner } from "../../components/loading-spinner";

type YearOption = { id: string; academicYear: number };

export default function YearPicker({
  options,
  selectedYear,
}: {
  options: YearOption[];
  selectedYear: number;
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
          aria-label="เลือกปีการศึกษา"
          value={selectedYear}
          disabled={isPending}
          onChange={(event) => {
            const option = options.find(item => item.academicYear === Number(event.target.value));
            if (option) selectTerm(option.id);
          }}
        >
          {options.length === 0 ? <option value={selectedYear}>{selectedYear}</option> : null}
          {options.map((option) => (
            <option key={option.academicYear} value={option.academicYear}>
              {option.academicYear}
            </option>
          ))}
        </select>
        <span className="terms-year-chevron" aria-hidden="true">⌄</span>
      </label>
      {isPending ? <span className="terms-year-loading"><LoadingSpinner size={14} hideText label="กำลังโหลดข้อมูล..." />กำลังโหลดข้อมูล...</span> : null}
    </div>
  );
}
