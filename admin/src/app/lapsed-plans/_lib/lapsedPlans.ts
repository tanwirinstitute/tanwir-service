import type { LapsedPlan } from "@tanwir/shared/types/lapsedPlans";
import { matchesQuery, uniqueSorted } from "@/lib/collections";
import { displayName } from "@/lib/people";
import type { CsvValue } from "@/lib/csv";

export type PlanStatus = LapsedPlan["status"];
export type StatusFilter = "all" | PlanStatus;
export const STATUS_FILTER_VALUES: readonly StatusFilter[] = ["all", "at-risk", "cancelled"];
export const ALL_COURSES = "all";

export type LapsedPlanFilters = { query: string; product: string; status: StatusFilter };

const DAY_MS = 86_400_000;

export function daysUntil(iso: string, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / DAY_MS));
}

export function planName(plan: LapsedPlan): string {
  return displayName({ firstName: plan.firstName, lastName: plan.lastName });
}

export function outstandingAmount(plan: LapsedPlan): number {
  return plan.expectedTotal - plan.amountPaid;
}

export function courseOptions(plans: readonly LapsedPlan[]): string[] {
  return uniqueSorted(plans.map((p) => p.courseLabel));
}

export function filterPlans(plans: readonly LapsedPlan[], { query, product, status }: LapsedPlanFilters): LapsedPlan[] {
  return plans.filter(
    (p) =>
      (product === ALL_COURSES || p.courseLabel === product) &&
      (status === "all" || p.status === status) &&
      matchesQuery(query, planName(p), p.email, p.phone)
  );
}

export type LapsedPlanStats = { atRisk: number; cancelled: number; outstanding: number };

export function planStats(plans: readonly LapsedPlan[], shown: readonly LapsedPlan[]): LapsedPlanStats {
  const atRisk = plans.filter((p) => p.status === "at-risk").length;
  return {
    atRisk,
    cancelled: plans.length - atRisk,
    outstanding: shown.reduce((sum, p) => sum + outstandingAmount(p), 0),
  };
}

export const CSV_HEADER = [
  "Status",
  "Name",
  "Email",
  "Phone",
  "Course",
  "Semester",
  "Installments paid",
  "Installment",
  "Paid",
  "Full price",
  "Outstanding",
  "Last payment",
  "Missed payment",
  "Cancels on",
] as const;

const day = (iso: string) => iso.slice(0, 10);

export function csvRows(plans: readonly LapsedPlan[]): CsvValue[][] {
  return plans.map((p) => [
    p.status === "at-risk" ? "At risk" : "Cancelled",
    planName(p),
    p.email,
    p.phone,
    p.courseLabel,
    p.semester,
    p.installmentsPaid,
    p.installmentAmount.toFixed(2),
    p.amountPaid.toFixed(2),
    p.expectedTotal.toFixed(2),
    outstandingAmount(p).toFixed(2),
    day(p.lastPaymentOn),
    day(p.missedPaymentOn),
    day(p.cancelsOn),
  ]);
}

export function csvFilename(academicYear: string): string {
  return `lapsed-payment-plans-${academicYear}.csv`;
}
