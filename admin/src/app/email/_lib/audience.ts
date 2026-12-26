import { groupBy } from "@/lib/collections";
import type { Audience, CourseCatalogEntry, EventCatalogEntry, SectionCatalogEntry } from "@tanwir/shared/types/email";

export type AudienceSelection =
  | { type: "all" }
  | { type: "event"; productId?: string }
  | { type: "course"; courseKey?: string; sectionKey?: string };

export type AudienceType = AudienceSelection["type"];

export const AUDIENCE_TYPES: readonly AudienceType[] = ["all", "course", "event"];

export const INITIAL_AUDIENCE: AudienceSelection = { type: "all" };

const SECTION_KEY_SEPARATOR = "__";

export function sectionKeyOf(section: SectionCatalogEntry): string {
  return `${section.academicYear}${SECTION_KEY_SEPARATOR}${section.semester}`;
}

export function parseSectionKey(key: string | undefined): Partial<SectionCatalogEntry> {
  if (!key) return {};
  const [academicYear, semester] = key.split(SECTION_KEY_SEPARATOR);
  return { academicYear, semester };
}

export function selectionForType(type: AudienceType): AudienceSelection {
  return { type };
}

export function selectCourse(
  selection: AudienceSelection,
  courseKey: string,
  courses: readonly CourseCatalogEntry[]
): AudienceSelection {
  const current = selection.type === "course" ? selection.sectionKey : undefined;
  const next = courses.find((c) => c.key === courseKey);
  const { academicYear, semester } = parseSectionKey(current);
  const keepSection =
    !next || !current || (academicYear === next.academicYear && semester !== undefined && next.semesters.includes(semester));
  return { type: "course", courseKey: courseKey || undefined, sectionKey: keepSection ? current : undefined };
}

export function selectSection(selection: AudienceSelection, sectionKey: string): AudienceSelection {
  const courseKey = selection.type === "course" ? selection.courseKey : undefined;
  return { type: "course", courseKey, sectionKey: sectionKey || undefined };
}

export function selectEvent(productId: string): AudienceSelection {
  return { type: "event", productId: productId || undefined };
}

export function findCourse(selection: AudienceSelection, courses: readonly CourseCatalogEntry[]): CourseCatalogEntry | undefined {
  return selection.type === "course" && selection.courseKey ? courses.find((c) => c.key === selection.courseKey) : undefined;
}

export function hasAudienceSelection(selection: AudienceSelection): boolean {
  if (selection.type === "all") return true;
  if (selection.type === "event") return Boolean(selection.productId);
  return Boolean(selection.courseKey) || Boolean(selection.sectionKey);
}

export function toAudienceRequest(selection: AudienceSelection, courses: readonly CourseCatalogEntry[]): Audience | null {
  if (!hasAudienceSelection(selection)) return null;
  if (selection.type === "all") return { type: "all" };
  if (selection.type === "event") return { type: "event", productId: selection.productId ?? "" };
  const { academicYear, semester } = parseSectionKey(selection.sectionKey);
  const course = findCourse(selection, courses);
  if (course) return { type: "course", productNames: course.productNames, academicYear: course.academicYear, semester };
  return { type: "course", academicYear, semester };
}

export function courseOptionLabel(course: CourseCatalogEntry): string {
  return course.key.startsWith("program:") ? `All ${course.displayName}` : course.displayName;
}

export function audienceLabel(
  selection: AudienceSelection,
  courses: readonly CourseCatalogEntry[],
  events: readonly EventCatalogEntry[]
): string {
  if (selection.type === "all") return "All students";
  if (selection.type === "event") {
    const event = events.find((e) => e.productId === selection.productId);
    return event ? `${event.productName} registrants` : "(choose an event)";
  }
  const { academicYear, semester } = parseSectionKey(selection.sectionKey);
  const course = findCourse(selection, courses);
  if (course) return `${courseOptionLabel(course)} — ${semester ? `${semester} ` : ""}${course.academicYear}`;
  return academicYear && semester ? `${semester} ${academicYear}` : "(choose a course or term)";
}

export type YearGroup<T> = { academicYear: string; items: T[] };

export function groupByAcademicYear<T extends { academicYear: string }>(items: readonly T[]): YearGroup<T>[] {
  return Array.from(groupBy(items, (item) => item.academicYear), ([academicYear, groupItems]) => ({
    academicYear,
    items: groupItems,
  })).sort((a, b) => b.academicYear.localeCompare(a.academicYear));
}

export function sectionGroups(
  course: CourseCatalogEntry | undefined,
  sections: readonly SectionCatalogEntry[]
): YearGroup<SectionCatalogEntry>[] {
  return groupByAcademicYear(
    course ? course.semesters.map((semester) => ({ academicYear: course.academicYear, semester })) : sections
  );
}
