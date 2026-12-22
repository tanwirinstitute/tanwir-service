const TERM_NAME_PATTERN = /\(?\s*(full\s*year|fall|spring|summer)(\s+(session|semester))?\s*\)?/gi;

const COURSE_NAME_ALIASES: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /^Foundations\s+(?:Year\s+)?(\d+)$/i, replacement: "Foundations Year $1" },
  { pattern: /^Associates\s+Year\s+(\d+)$/i, replacement: "Associates Program Year $1" },
];

export const NAME_YEAR_PREFIX_PATTERN = /^\s*(?:\d{2}\/\d{2}|\d{4})\s*[|:–—-]\s*/;

export function normalizeCourseName(productName: string): string {
  const stripped = productName
    .replace(NAME_YEAR_PREFIX_PATTERN, "")
    .replace(TERM_NAME_PATTERN, " ")
    .replace(/[|:–—-]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!stripped) return productName.trim();
  const alias = COURSE_NAME_ALIASES.find(({ pattern }) => pattern.test(stripped));
  return alias ? stripped.replace(alias.pattern, alias.replacement) : stripped;
}

const PROGRAM_BY_COURSE: Record<string, string> = {
  "Foundations Year 1": "Prophetic Guidance",
  "Foundations Year 2": "Prophetic Guidance",
  "The Journey": "Prophetic Guidance",
  "Associates Post Grad": "Associates Program",
};

const PROGRAM_PREFIXES = ["Prophetic Guidance", "Associates Program", "Taqwa for Teens", "Advanced Studies"];

export function programForCourse(displayName: string): string | null {
  const fromTable = PROGRAM_BY_COURSE[displayName];
  if (fromTable) return fromTable;
  const lower = displayName.toLowerCase();
  return PROGRAM_PREFIXES.find((prefix) => lower.startsWith(prefix.toLowerCase())) ?? null;
}

export function courseGroupName(productName: string): string {
  const displayName = normalizeCourseName(productName);
  return programForCourse(displayName) ?? displayName;
}
