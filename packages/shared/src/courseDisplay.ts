/**
 * Display normalization for course records: one consistent course label
 * ("Foundations | Year 1 | Spring | 2026-2027") and one gender vocabulary
 * ("Brother" / "Sister"), regardless of which Squarespace product spelling
 * or checkout-form era a record came from. Pure string logic, safe to bundle
 * into client components.
 */
import { normalizeCourseName } from "./coursePrograms";

export type Gender = "Brother" | "Sister";

/**
 * Checkout forms have asked "Gender" with both Male/Female and
 * Brother/Sister answers (live data, Dec 2026: 249 Male, 175 Female, 148
 * Brother, 150 Sister). Anything unrecognized is treated as unknown.
 */
export function normalizeGender(value: string | null | undefined): Gender | null {
  const v = value?.trim().toLowerCase();
  if (!v) return null;
  if (v === "male" || v === "brother" || v === "m" || v === "man") return "Brother";
  if (v === "female" || v === "sister" || v === "f" || v === "woman") return "Sister";
  return null;
}

/**
 * Gender for a course record: the checkout answer, falling back to a
 * "Gender" variant option (1 on 1 Quran & Tajweed sells gendered time slots
 * as variants instead of asking at checkout).
 */
export function courseGender(course: { gender: string | null; variantOptions?: Record<string, string> }): Gender | null {
  return normalizeGender(course.gender) ?? normalizeGender(course.variantOptions?.Gender);
}

export interface CourseLabelParts {
  course: string;
  section: string | null;
}

/** "Year 1", "Post Grad", etc. from a free-form section string; null if none. */
function parseSection(text: string): string | null {
  if (/post\s*grad/i.test(text)) return "Post Grad";
  const year = text.match(/\byear\s*(\d+)\b/i) ?? text.match(/^(\d+)$/);
  return year ? `Year ${year[1]}` : null;
}

/**
 * Splits a product into course + section. Covers every spelling in the
 * catalog as of Dec 2026, e.g.:
 *   "Foundations 1 | Spring Session"            -> Foundations / Year 1
 *   "Prophetic Guidance" + Section "Foundations - Year 2" -> Foundations / Year 2
 *   "Prophetic Guidance" + Section "The Journey (Post Grad)" -> The Journey
 *   "Associates Program - Year 3"               -> Associates Program / Year 3
 *   "Associates Program" + Section "Post Grad"  -> Associates Program / Post Grad
 *   "Associates Post Grad | Full Year"          -> Associates Program / Post Grad
 *   "2026 | Summer | Taqwa for Teens"           -> Taqwa for Teens
 */
export function courseLabelParts(productName: string, variantOptions: Record<string, string> = {}): CourseLabelParts {
  let name = normalizeCourseName(productName).replace(/^\d{4}\s+/, "").trim();
  const variantSection = variantOptions.Section?.trim() ?? "";
  const variantYear = variantOptions.Year?.trim() ?? "";

  // The 2025-2026 "Prophetic Guidance" product sold every level as a
  // Section variant; name the course after the level actually bought.
  if (/^prophetic guidance$/i.test(name) && variantSection) {
    if (/journey/i.test(variantSection)) return { course: "The Journey", section: null };
    if (/foundations/i.test(variantSection)) {
      return { course: "Foundations", section: parseSection(variantSection) ?? parseSection(variantYear) };
    }
  }

  if (/^the journey$/i.test(name)) return { course: "The Journey", section: null };

  const foundations = name.match(/^foundations(?:\s+year)?\s+(\d+)$/i);
  if (foundations) return { course: "Foundations", section: `Year ${foundations[1]}` };

  if (/^associates post grad$/i.test(name)) return { course: "Associates Program", section: "Post Grad" };
  const associates = name.match(/^associates program(?:\s+year\s+(\d+))?$/i);
  if (associates) {
    const section = associates[1] ? `Year ${associates[1]}` : parseSection(variantSection);
    return { course: "Associates Program", section };
  }

  if (/^advanced studies(?:\s+program)?$/i.test(name)) name = "Advanced Studies";

  return { course: name, section: variantSection ? parseSection(variantSection) : null };
}

/**
 * "Course | Section | Semester | Academic year", skipping a missing section.
 * Pass the session's semester (not the course's) for a Full Year purchase
 * split into Fall/Spring sessions.
 */
export function courseLabel(
  productName: string,
  variantOptions: Record<string, string> | undefined,
  semester: string,
  academicYear: string
): string {
  const { course, section } = courseLabelParts(productName, variantOptions);
  return [course, section, semester, academicYear].filter(Boolean).join(" | ");
}
