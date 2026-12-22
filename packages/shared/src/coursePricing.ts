import { semesterFromName } from "./academicTerm";
import { normalizeCourseName } from "./coursePrograms";

export const COURSE_LIST_PRICES: Record<string, number> = {
  "Associates Program": 1000,
  "Associates Program - Year 1": 1000,
  "Associates Program - Year 2": 1000,
  "Associates Program - Year 3": 1000,
  "Associates Post Grad | Fall Session": 175,
  "Associates Post Grad | Full Year": 350,
  "Prophetic Guidance": 400,
  "Foundations Year 1 | Full Year": 400,
  "Foundations Year 1 | Fall Session": 250,
  "Foundations Year 2 | Full Year": 400,
  "Foundations Year 2 | Fall Session": 250,
  "Foundations 1 | Spring Session": 250,
  "Foundations 2 | Spring Session": 250,
  "Foundations Year 1 | Spring Session": 250,
  "Foundations Year 2 | Spring Session": 250,
  "The Journey | Spring Session": 250,
  "The Journey | Full Year": 400,
  "The Journey | Fall Session": 250,
  "Advanced Studies | Full Year": 500,
  "Advanced Studies | Fall Session": 250,
  "Taqwa for Teens": 500,
  "Taqwa for Teens | Full Year": 500,
  "Taqwa for Teens | Fall Session": 250,
  "Taqwa for Teens (Spring Semester)": 250,
};

const SEMESTER_LIST_PRICES: Record<string, number> = {
  "Taqwa for Teens|Spring": 250,
};

function canonicalPriceKey(productName: string): string {
  return `${normalizeCourseName(productName).toLowerCase()}|${semesterFromName(productName) ?? ""}`;
}

let canonicalPrices: Map<string, number> | null = null;
function canonicalListPrice(productName: string): number | null {
  if (!canonicalPrices) {
    canonicalPrices = new Map();
    for (const [name, price] of Object.entries(COURSE_LIST_PRICES)) {
      const key = canonicalPriceKey(name);
      if (!canonicalPrices.has(key)) canonicalPrices.set(key, price);
    }
  }
  return canonicalPrices.get(canonicalPriceKey(productName)) ?? null;
}

export function getCourseListPrice(productName: string, semester?: string | null): number | null {
  const bySemester = semester ? SEMESTER_LIST_PRICES[`${productName}|${semester}`] : undefined;
  return bySemester ?? COURSE_LIST_PRICES[productName] ?? canonicalListPrice(productName);
}
