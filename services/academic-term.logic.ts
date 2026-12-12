export type TermSelection = {
  id: string;
  isActive: boolean;
};

export type AcademicTermPeriod = {
  academicYear: number;
  semester: number;
};

export function isAnnualPromotion(
  sourceTerm: AcademicTermPeriod,
  targetTerm: AcademicTermPeriod,
) {
  return (
    sourceTerm.semester === 2 &&
    targetTerm.semester === 1 &&
    targetTerm.academicYear === sourceTerm.academicYear + 1
  );
}

export function proposedPromotionYearLevel(yearLevel: number) {
  return yearLevel === 1 || yearLevel === 2 ? yearLevel + 1 : null;
}

export type PromotionClassGroup = {
  programLevel: string;
  yearLevel: number;
  section: string;
};

export type PromotionClassGroupOverride = {
  yearLevel?: number;
  section?: string;
};

export function resolveAnnualPromotionClassGroup(
  source: PromotionClassGroup,
  override?: PromotionClassGroupOverride,
): PromotionClassGroup | null {
  const proposedYearLevel = proposedPromotionYearLevel(source.yearLevel);
  if (proposedYearLevel === null) return null;

  return {
    ...source,
    yearLevel: override?.yearLevel ?? proposedYearLevel,
    section: override?.section ?? source.section,
  };
}

export function defaultAcademicTermId(
  terms: TermSelection[],
  requestedId?: string,
) {
  const requested = terms.find((term) => term.id === requestedId);
  return (
    requested?.id ??
    terms.find((term) => term.isActive)?.id ??
    terms[0]?.id
  );
}

export type DateRange = { gte: Date; lt: Date };
export type TermDateRange = {
  startDate: Date | null;
  endDate: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function intersectDateRangeWithTerm(
  range: DateRange,
  term: TermDateRange,
): DateRange | null {
  if (!term.startDate || !term.endDate) return null;

  const start = Math.max(range.gte.getTime(), term.startDate.getTime());
  const end = Math.min(
    range.lt.getTime(),
    term.endDate.getTime() + DAY_MS,
  );

  return start < end ? { gte: new Date(start), lt: new Date(end) } : null;
}
