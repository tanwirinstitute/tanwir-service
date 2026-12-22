import { courseGroupName, normalizeCourseName } from "@tanwir/shared/coursePrograms";
import { getCourseListPrice } from "@tanwir/shared/coursePricing";

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export const SCHOLARSHIP_CUTOFF_ISO = "2026-08-20T00:00:00.000Z";
const SCHOLARSHIP_CUTOFF_MS = Date.parse(SCHOLARSHIP_CUTOFF_ISO);

export function isOnOrAfterCutoff(millis: number | null): boolean {
  return millis !== null && millis >= SCHOLARSHIP_CUTOFF_MS;
}

export function normalizeZakat(value: string | null | undefined): "yes" | "no" | "unknown" {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "yes") return "yes";
  if (v === "no") return "no";
  return "unknown";
}

export function normalizeConsented(value: string | boolean | null | undefined): "yes" | "unknown" {
  if (value === true) return "yes";
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "yes" || v === "yes, i consent") return "yes";
  }
  return "unknown";
}

export const CONSENTED_CANONICAL_VALUE = "Yes, I consent";

export function normalizeStatus(value: string | null | undefined): "approved" | "denied" | "unknown" {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "approved") return "approved";
  if (v === "denied") return "denied";
  return "unknown";
}

export function parseAwardPercentage(need: string | null | undefined): number | null {
  const m = /(\d+(?:\.\d+)?)/.exec(need ?? "");
  return m ? Number(m[1]) : null;
}

const SCHOLARSHIP_COURSE_TO_PROGRAM_GROUP: Record<string, string> = {
  "Youth Program": "Taqwa for Teens",
};

export function scholarshipProgramGroup(course: string | null | undefined): string | null {
  const trimmed = (course ?? "").trim();
  if (!trimmed) return null;
  return SCHOLARSHIP_COURSE_TO_PROGRAM_GROUP[trimmed] ?? courseGroupName(trimmed);
}

const SCHOLARSHIP_COURSE_TO_PRODUCT_NAME: Record<string, string> = {
  "Prophetic Guidance - Year 1": "Foundations Year 1",
  "Prophetic Guidance - Year 2": "Foundations Year 2",
  "Prophetic Guidance - Post Grad": "The Journey",
};

export function scholarshipExpectedProductName(course: string | null | undefined): string | null {
  const trimmed = (course ?? "").trim();
  return trimmed ? SCHOLARSHIP_COURSE_TO_PRODUCT_NAME[trimmed] ?? null : null;
}

export function twoDigitYear(millis: number | null): string | null {
  if (millis === null) return null;
  return String(new Date(millis).getUTCFullYear()).slice(-2);
}

export interface FaidCode {
  type: string;
  programCode: string;
  percentage: number;
  year: string;
}

const FAID_CODE_PATTERN = /^([A-Z0-9]{2,6})-([A-Z0-9]{2,6})-(\d{1,3})-(\d{2})-[A-Z0-9]+$/;

export function parseFaidPromoCode(promoCode: string): FaidCode | null {
  const match = FAID_CODE_PATTERN.exec(promoCode.trim().toUpperCase());
  if (!match) return null;
  const [, type, programCode, percentage, year] = match;
  if (type !== "FAID") return null;
  return { type, programCode, percentage: Number(percentage), year };
}

export interface CourseDiscountLine {
  promoCode: string;
  amountValue: number;
}

export interface CoursePurchase {
  id: string;
  productName: string;
  courseLabel: string;
  semester: string | null;
  pricePaidValue: number;
  discountLines: CourseDiscountLine[];
  enrolleeNames: string[];
}

export interface FaidRedemption {
  courseId: string;
  productName: string;
  courseLabel: string;
  semester: string | null;
  promoCode: string;
  faid: FaidCode;
  amountValue: number;
  enrolleeNames: string[];
}

export function extractFaidRedemptions(courses: CoursePurchase[]): FaidRedemption[] {
  const out: FaidRedemption[] = [];
  for (const course of courses) {
    for (const line of course.discountLines) {
      const faid = parseFaidPromoCode(line.promoCode);
      if (!faid) continue;
      out.push({
        courseId: course.id,
        productName: course.productName,
        courseLabel: course.courseLabel,
        semester: course.semester,
        promoCode: line.promoCode,
        faid,
        amountValue: line.amountValue,
        enrolleeNames: course.enrolleeNames,
      });
    }
  }
  return out;
}

export type ScholarshipMatch =
  | { kind: "no-discount-found" }
  | { kind: "matched"; redemption: FaidRedemption }
  | { kind: "ambiguous"; redemptions: FaidRedemption[] };

export function matchScholarshipToDiscount(
  applicantFullName: string | null,
  needPercent: number | null,
  reviewYear: string | null,
  programGroup: string | null,
  expectedProductName: string | null,
  redemptions: FaidRedemption[]
): ScholarshipMatch {
  if (redemptions.length === 0) return { kind: "no-discount-found" };

  let pool = redemptions;

  if (applicantFullName) {
    const normalizedApplicant = normalizeName(applicantFullName);
    const byName = pool.filter((r) => r.enrolleeNames.some((n) => normalizeName(n) === normalizedApplicant));
    if (byName.length > 0) pool = byName;
  }
  if (pool.length === 1) return { kind: "matched", redemption: pool[0] };

  if (expectedProductName !== null) {
    const byProduct = pool.filter((r) => normalizeCourseName(r.productName) === expectedProductName);
    if (byProduct.length > 0) pool = byProduct;
  }
  if (pool.length === 1) return { kind: "matched", redemption: pool[0] };

  if (reviewYear !== null) {
    const byYear = pool.filter((r) => r.faid.year === reviewYear);
    if (byYear.length > 0) pool = byYear;
  }
  if (pool.length === 1) return { kind: "matched", redemption: pool[0] };

  if (programGroup !== null) {
    const byGroup = pool.filter((r) => courseGroupName(r.productName) === programGroup);
    if (byGroup.length > 0) pool = byGroup;
  }
  if (pool.length === 1) return { kind: "matched", redemption: pool[0] };

  if (needPercent !== null) {
    const byPercent = pool.filter((r) => r.faid.percentage === needPercent);
    if (byPercent.length > 0) pool = byPercent;
  }
  if (pool.length === 1) return { kind: "matched", redemption: pool[0] };

  return { kind: "ambiguous", redemptions: pool };
}

export function committedAmount(redemption: FaidRedemption): number | null {
  const listPrice = getCourseListPrice(redemption.productName, redemption.semester);
  if (listPrice === null) return null;
  return (listPrice * redemption.faid.percentage) / 100;
}

export function formatMoney(value: number): string {
  return value.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
