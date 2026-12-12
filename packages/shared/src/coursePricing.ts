import { semesterFromName } from "./academicTerm";
import { normalizeCourseName } from "./coursePrograms";

/**
 * Full (list) price per course offering, by exact Squarespace productName.
 * Not derivable from Firestore or the Squarespace Orders API — an order's
 * own subtotal only reflects one payment-plan installment when the
 * purchaser chose to pay over time (confirmed against live order data, Sep
 * 2026: the same lineItemId recurs across a new order roughly every 30
 * days, one installment each), not the course's real price. There's no
 * Products/Inventory API access configured to pull this authoritatively
 * either, so these are hand-entered from the Financial Aid Committee
 * (Sep 2026) — update this table when a program's pricing changes.
 */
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
  // Spring 2027 sessions (added Dec 2026). Priced the same as the Fall
  // Session — unconfirmed by the committee. The Foundations product went
  // live as "Foundations 1 | ..."; the "Year" spellings are listed too in
  // case the other two use them.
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

/**
 * Per-semester overrides, checked before COURSE_LIST_PRICES, for products
 * whose name doesn't say the term. The "Taqwa for Teens" product was a
 * $500 full-year listing, then (Dec 2026) became the $250 Spring Session
 * listing under the same name, tagged "Spring Session" in Squarespace — so
 * the semester stored on the course record is the only way to tell them
 * apart. Keyed by `${productName}|${semester}`.
 */
const SEMESTER_LIST_PRICES: Record<string, number> = {
  "Taqwa for Teens|Spring": 250,
};

/**
 * Spelling-independent key: normalized course name + the term the name
 * states. "26/27 | Foundations Year 1 | Full Year" and "Foundations Year 1 |
 * Full Year" share a key, as do "26/27 | Associates Program | Year 1" and
 * "Associates Program - Year 1", so renaming a product or pricing plan in
 * Squarespace doesn't lose its price.
 */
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
