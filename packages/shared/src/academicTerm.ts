export type Semester = "Fall" | "Spring" | "Summer" | "Full Year";

export interface Term {
  semester: Semester;
  academicYear: string;
}

const NAME_PATTERNS: Array<{ pattern: RegExp; semester: Semester }> = [
  { pattern: /full\s*year/i, semester: "Full Year" },
  { pattern: /\bfall\b/i, semester: "Fall" },
  { pattern: /\bspring\b/i, semester: "Spring" },
  { pattern: /\bsummer\b/i, semester: "Summer" },
];

function cycleStartYearForMonth(month: number, year: number): number {
  return month >= 7 ? year : year - 1;
}

function semesterFromMonth(month: number): Semester {
  if (month >= 7 && month <= 9) return "Fall";
  if (month >= 10 || month <= 2) return "Spring";
  return "Summer";
}

function deriveTermFromDate(purchasedOn: string): Term {
  const date = new Date(purchasedOn);
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  const cycleStartYear = cycleStartYearForMonth(month, year);
  return { semester: semesterFromMonth(month), academicYear: `${cycleStartYear}-${cycleStartYear + 1}` };
}

type NamedSemester = Exclude<Semester, "Full Year">;

const SEMESTER_HOME: Record<NamedSemester, { month: number; yearOffset: number }> = {
  Fall: { month: 8, yearOffset: 0 },
  Spring: { month: 12, yearOffset: 0 },
  Summer: { month: 4, yearOffset: 1 },
};

function homeDate(semester: NamedSemester, cycleStartYear: number): Date {
  const { month, yearOffset } = SEMESTER_HOME[semester];
  return new Date(Date.UTC(cycleStartYear + yearOffset, month - 1, 15));
}

function nearestCycleStartYear(semester: NamedSemester, purchasedOn: string): number {
  const purchaseDate = new Date(purchasedOn);
  const purchaseYear = purchaseDate.getUTCFullYear();

  let best = purchaseYear;
  let bestDiffMs = Infinity;
  for (const candidate of [purchaseYear - 1, purchaseYear, purchaseYear + 1]) {
    const diff = Math.abs(homeDate(semester, candidate).getTime() - purchaseDate.getTime());
    if (diff < bestDiffMs) {
      bestDiffMs = diff;
      best = candidate;
    }
  }
  return best;
}

const FULL_YEAR_PROGRAM_EARLY_REGISTRATION_MONTH = 5;
const FULL_YEAR_PROGRAM_PATTERNS: RegExp[] = [
  /^\s*(?:(?:\d{2}\/\d{2}|\d{4})\s*\|\s*)?associates\s+(?:program\b|year\s+\d)/i,
];

function isFullYearProgram(productName: string): boolean {
  return FULL_YEAR_PROGRAM_PATTERNS.some((pattern) => pattern.test(productName));
}

export function academicYearFromName(name: string): string | null {
  const m = /^\s*(\d{2})\/(\d{2})\s*\|/.exec(name);
  if (!m || Number(m[2]) !== (Number(m[1]) + 1) % 100) return null;
  const start = 2000 + Number(m[1]);
  return `${start}-${start + 1}`;
}

export function semesterFromName(text: string): Semester | null {
  return matchName(text);
}

function matchName(text: string): Semester | null {
  for (const { pattern, semester } of NAME_PATTERNS) {
    if (pattern.test(text)) return semester;
  }
  return null;
}

function matchTags(tags: readonly string[]): Semester | null {
  for (const tag of tags) {
    const semester = matchName(tag);
    if (semester) return semester;
  }
  return null;
}

export function deriveTerm(
  productName: string,
  plan: string | undefined,
  purchasedOn: string,
  productTags: readonly string[] = []
): Term {
  const term = deriveTermFromSources(productName, plan, purchasedOn, productTags);
  const namedYear = academicYearFromName(productName);
  return namedYear ? { ...term, academicYear: namedYear } : term;
}

function deriveTermFromSources(
  productName: string,
  plan: string | undefined,
  purchasedOn: string,
  productTags: readonly string[]
): Term {
  if (isFullYearProgram(productName)) {
    const date = new Date(purchasedOn);
    const month = date.getUTCMonth() + 1;
    const year = date.getUTCFullYear();
    const cycleStartYear = month >= FULL_YEAR_PROGRAM_EARLY_REGISTRATION_MONTH ? year : year - 1;
    return { semester: "Full Year", academicYear: `${cycleStartYear}-${cycleStartYear + 1}` };
  }

  const semester = matchName(productName) ?? (plan ? matchName(plan) : null) ?? matchTags(productTags);

  if (semester === "Full Year") {
    const date = new Date(purchasedOn);
    const cycleStartYear = cycleStartYearForMonth(date.getUTCMonth() + 1, date.getUTCFullYear());
    return { semester, academicYear: `${cycleStartYear}-${cycleStartYear + 1}` };
  }

  if (semester) {
    const cycleStartYear = nearestCycleStartYear(semester, purchasedOn);
    return { semester, academicYear: `${cycleStartYear}-${cycleStartYear + 1}` };
  }

  return deriveTermFromDate(purchasedOn);
}

export const ACTIVE_REGISTRATION_ACADEMIC_YEAR = "2026-2027";

function academicYearStart(academicYear: string): number {
  return parseInt(academicYear.slice(0, 4), 10);
}

export function isAcademicYearAtOrAfter(academicYear: string, referenceYear: string): boolean {
  return academicYearStart(academicYear) >= academicYearStart(referenceYear);
}
