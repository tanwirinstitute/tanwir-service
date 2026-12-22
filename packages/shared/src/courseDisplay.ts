import { normalizeCourseName } from "./coursePrograms";

export type Gender = "Brother" | "Sister";

export function normalizeGender(value: string | null | undefined): Gender | null {
  const v = value?.trim().toLowerCase();
  if (!v) return null;
  if (v === "male" || v === "brother" || v === "m" || v === "man") return "Brother";
  if (v === "female" || v === "sister" || v === "f" || v === "woman") return "Sister";
  return null;
}

export function courseGender(course: { gender: string | null; variantOptions?: Record<string, string> }): Gender | null {
  return normalizeGender(course.gender) ?? normalizeGender(course.variantOptions?.Gender);
}

export interface CourseLabelParts {
  course: string;
  section: string | null;
}

function parseSection(text: string): string | null {
  if (/post\s*grad/i.test(text)) return "Post Grad";
  const year = text.match(/\byear\s*(\d+)\b/i) ?? text.match(/^(\d+)$/);
  return year ? `Year ${year[1]}` : null;
}

export function courseLabelParts(productName: string, variantOptions: Record<string, string> = {}): CourseLabelParts {
  let name = normalizeCourseName(productName).replace(/^\d{4}\s+/, "").trim();
  const variantSection = variantOptions.Section?.trim() ?? "";
  const variantYear = variantOptions.Year?.trim() ?? "";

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

export function courseLabel(
  productName: string,
  variantOptions: Record<string, string> | undefined,
  semester: string,
  academicYear: string
): string {
  const { course, section } = courseLabelParts(productName, variantOptions);
  return [course, section, semester, academicYear].filter(Boolean).join(" | ");
}
