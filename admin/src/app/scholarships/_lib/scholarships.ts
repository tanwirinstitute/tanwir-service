import type { DatasetRow } from "@tanwir/shared/adminData";
import { courseLabel } from "@tanwir/shared/courseDisplay";
import type { FirestoreTimestamp } from "@tanwir/shared/firestore";
import type { ScholarshipRecord } from "@tanwir/shared/types/scholarship";
import { groupBy, matchesQuery } from "@/lib/collections";
import { enrolleeNames } from "@/lib/enrolleeNames";
import { normalizeEmail } from "@/lib/people";
import {
  committedAmount,
  extractFaidRedemptions,
  isOnOrAfterCutoff,
  matchScholarshipToDiscount,
  normalizeConsented,
  normalizeStatus,
  normalizeZakat,
  parseAwardPercentage,
  scholarshipExpectedProductName,
  scholarshipProgramGroup,
  twoDigitYear,
  type CoursePurchase,
  type ScholarshipMatch,
} from "./scholarshipMatching";

export type ScholarshipWithId = ScholarshipRecord & { id: string };

export const STATUS_FILTERS = ["all", "approved", "denied"] as const;
export const ZAKAT_FILTERS = ["all", "yes", "no"] as const;
export const CONSENT_FILTERS = ["all", "yes"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];
export type ZakatFilter = (typeof ZAKAT_FILTERS)[number];
export type ConsentFilter = (typeof CONSENT_FILTERS)[number];

export interface ScholarshipFilters {
  query: string;
  status: StatusFilter;
  zakat: ZakatFilter;
  consent: ConsentFilter;
}

export const DEFAULT_FILTERS: ScholarshipFilters = { query: "", status: "approved", zakat: "all", consent: "all" };

export interface ScholarshipRow {
  scholarship: ScholarshipWithId;
  status: "approved" | "denied" | "unknown";
  zakat: "yes" | "no" | "unknown";
  consented: "yes" | "unknown";
  reviewMillis: number | null;
  countsTowardCoverage: boolean;
  match: ScholarshipMatch;
  amountCovered: number | null;
}

export interface ScholarshipSummary {
  approvedCount: number;
  eligibleCount: number;
  consentedCount: number;
  totalCovered: number;
  needsReview: number;
}

function toMillis(value: FirestoreTimestamp | string | null | undefined): number | null {
  return value && typeof value === "object" ? value.toMillis() : null;
}

function toCoursePurchase(course: DatasetRow<"courses">): CoursePurchase {
  return {
    productName: course.productName,
    courseLabel: courseLabel(course.productName, course.variantOptions, course.semester, course.academicYear),
    semester: course.semester ?? null,
    discountLines: (course.discountLines ?? []).map((line) => ({
      promoCode: line.promoCode,
      amountValue: Number.parseFloat(line.amount?.value ?? "0") || 0,
    })),
    enrolleeNames: enrolleeNames(course.formResponses),
  };
}

export function groupCoursesByStudent(courses: readonly DatasetRow<"courses">[]): Map<string, CoursePurchase[]> {
  const grouped = groupBy(courses, (course) => course.studentId || null);
  return new Map(Array.from(grouped, ([studentId, list]) => [studentId, list.map(toCoursePurchase)]));
}

function computeMatch(
  s: ScholarshipRecord,
  reviewMillis: number | null,
  coursesByStudent: ReadonlyMap<string, CoursePurchase[]>
): ScholarshipMatch {
  const redemptions = extractFaidRedemptions(coursesByStudent.get(normalizeEmail(s.email ?? "")) ?? []);
  const applicantFullName = [s.firstName, s.lastName].filter(Boolean).join(" ") || null;
  return matchScholarshipToDiscount(
    applicantFullName,
    parseAwardPercentage(s.need),
    twoDigitYear(reviewMillis),
    scholarshipProgramGroup(s.course),
    scholarshipExpectedProductName(s.course),
    redemptions
  );
}

export function classifyScholarship(
  scholarship: ScholarshipWithId,
  coursesByStudent: ReadonlyMap<string, CoursePurchase[]>
): ScholarshipRow | null {
  const reviewMillis = toMillis(scholarship.reviewDate) ?? toMillis(scholarship.submittedAt);
  if (!isOnOrAfterCutoff(reviewMillis)) return null;

  const status = normalizeStatus(scholarship.status);
  const zakat = normalizeZakat(scholarship.zakat);
  const consented = normalizeConsented(scholarship.consented);
  const countsTowardCoverage = status === "approved" && zakat === "yes" && consented === "yes";
  const match = computeMatch(scholarship, reviewMillis, coursesByStudent);
  const amountCovered = countsTowardCoverage && match.kind === "matched" ? committedAmount(match.redemption) : null;

  return { scholarship, status, zakat, consented, reviewMillis, countsTowardCoverage, match, amountCovered };
}

export function classifyScholarships(
  scholarships: readonly ScholarshipWithId[],
  coursesByStudent: ReadonlyMap<string, CoursePurchase[]>
): ScholarshipRow[] {
  return scholarships
    .map((scholarship) => classifyScholarship(scholarship, coursesByStudent))
    .filter((row) => row !== null)
    .sort((a, b) => (b.reviewMillis ?? 0) - (a.reviewMillis ?? 0));
}

export function filterScholarshipRows(rows: readonly ScholarshipRow[], filters: ScholarshipFilters): ScholarshipRow[] {
  return rows.filter(
    ({ scholarship: s, status, zakat, consented }) =>
      (filters.status === "all" || status === filters.status) &&
      (filters.zakat === "all" || zakat === filters.zakat) &&
      (filters.consent === "all" || consented === filters.consent) &&
      matchesQuery(filters.query, s.firstName, s.lastName, s.email, s.course, s.form)
  );
}

export function summarizeScholarships(rows: readonly ScholarshipRow[]): ScholarshipSummary {
  return rows.reduce<ScholarshipSummary>(
    (sum, row) => {
      if (row.status !== "approved") return sum;
      sum.approvedCount += 1;
      if (row.zakat !== "yes") return sum;
      sum.eligibleCount += 1;
      if (!row.countsTowardCoverage) return sum;
      sum.consentedCount += 1;
      if (row.amountCovered === null) sum.needsReview += 1;
      else sum.totalCovered += row.amountCovered;
      return sum;
    },
    { approvedCount: 0, eligibleCount: 0, consentedCount: 0, totalCovered: 0, needsReview: 0 }
  );
}

export function filtersActive(filters: ScholarshipFilters): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.status !== DEFAULT_FILTERS.status ||
    filters.zakat !== DEFAULT_FILTERS.zakat ||
    filters.consent !== DEFAULT_FILTERS.consent
  );
}
