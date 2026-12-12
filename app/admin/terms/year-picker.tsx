"use client";

import { useRouter } from "next/navigation";

type YearOption = { id: string; academicYear: number };

export default function YearPicker({
  options,
  selectedTermId,
}: {
  options: YearOption[];
  selectedTermId: string;
}) {
  const router = useRouter();

  return (
    <label className="terms-year-label">
      <span>ปีการศึกษา</span>
      <select
        aria-label="เลือกปีการศึกษา"
        value={selectedTermId}
        onChange={(event) =>
          router.push(
            `/admin/terms?targetTermId=${encodeURIComponent(event.target.value)}`,
          )
        }
      >
        {options.map((option) => (
          <option key={option.academicYear} value={option.id}>
            {option.academicYear}
          </option>
        ))}
      </select>
      <span className="terms-year-chevron" aria-hidden="true">⌄</span>
    </label>
  );
}
