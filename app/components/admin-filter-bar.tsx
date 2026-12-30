import AutoSubmitFilterForm from "./auto-submit-filter-form";
import "./admin-filter-bar.css";

type TermOption = { id: string; academicYear: number; semester: number };

export default function AdminFilterBar({
  action,
  prefix,
  termName,
  termId,
  terms,
  shopCodes,
  gradeLevels,
  sections,
  pageSize,
  pageSizes = [10, 20, 50, 100],
  query = "",
  shopCode = "",
  gradeLevel = "",
  section = "",
  hiddenFields,
}: {
  action: string;
  prefix: string;
  termName: string;
  termId: string;
  terms: TermOption[];
  shopCodes: string[];
  gradeLevels: number[];
  sections: string[];
  pageSize: number;
  pageSizes?: number[];
  query?: string;
  shopCode?: string;
  gradeLevel?: string;
  section?: string;
  hiddenFields: Record<string, string>;
}) {
  const activeFilterCount = [shopCode, gradeLevel, section].filter(Boolean).length;
  return (
    <AutoSubmitFilterForm method="get" action={action} className="report-filter" role="search">
      {Object.entries(hiddenFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="report-search relative min-w-0">
        <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8696ae]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        </span>
        <label htmlFor={`${prefix}-q`} className="sr-only">ค้นหาชื่อ / รหัสนักศึกษา</label>
        <input id={`${prefix}-q`} name="q" type="search" defaultValue={query} placeholder="ค้นหาชื่อ / รหัสนักศึกษา…" maxLength={100} className="input !min-h-[48px] !pl-11" />
      </div>
      <details className="report-filter-disclosure">
        <summary>ตัวกรอง ({activeFilterCount})</summary>
        <div className="report-filter-controls">
      <label htmlFor={`${prefix}-term`} className="sr-only">เลือกภาคเรียน</label>
      <select id={`${prefix}-term`} name={termName} defaultValue={termId} className="input !min-h-[48px] w-full">
        {terms.map((term) => <option key={term.id} value={term.id}>ภาค {term.semester}/{term.academicYear}</option>)}
      </select>
      <label htmlFor={`${prefix}-shop`} className="sr-only">ร้าน</label>
      <select id={`${prefix}-shop`} name="shopCode" defaultValue={shopCode} className="input !min-h-[48px] w-full">
        <option value="">ทุกร้าน</option>
        {shopCodes.map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
      <label htmlFor={`${prefix}-grade`} className="sr-only">ชั้นปี</label>
      <select id={`${prefix}-grade`} name="gradeLevel" defaultValue={gradeLevel} className="input !min-h-[48px] w-full">
        <option value="">ทุกชั้นปี</option>
        {gradeLevels.map((level) => <option key={level} value={level}>ปี {level}</option>)}
      </select>
      <label htmlFor={`${prefix}-section`} className="sr-only">ห้อง</label>
      <select id={`${prefix}-section`} name="section" defaultValue={section} className="input !min-h-[48px] w-full">
        <option value="">ทุกห้อง</option>
        {sections.map((section) => <option key={section} value={section}>ห้อง {section}</option>)}
      </select>
      <label htmlFor={`${prefix}-page-size`} className="sr-only">จำนวนรายการต่อหน้า</label>
      <select id={`${prefix}-page-size`} name="pageSize" defaultValue={String(pageSize)} className="input !min-h-[48px] w-full">
        {pageSizes.map((size) => <option key={size} value={size}>{size} / หน้า</option>)}
      </select>
      <button type="submit" className="btn btn-primary w-full sm:w-28">ค้นหา</button>
        </div>
      </details>
    </AutoSubmitFilterForm>
  );
}
