/**
 * Lapsed payment plan report, built by api/src/server/lapsedPlans.ts.
 */

export interface LapsedPlan {
  lineItemId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  productName: string;
  /** "Course | Section | Semester | Academic year" — see @/lib/courseDisplay. */
  courseLabel: string;
  semester: string;
  installmentsPaid: number;
  installmentAmount: number;
  amountPaid: number;
  expectedTotal: number;
  lastPaymentOn: string;
  /** When the installment after lastPaymentOn was due. */
  missedPaymentOn: string;
  /** When Squarespace cancels (or cancelled) the plan: missedPaymentOn + 15 days. */
  cancelsOn: string;
  /** at-risk: still inside the 15-day window, reach out. cancelled: past it, remediate manually. */
  status: "at-risk" | "cancelled";
}

export interface LapsedPlansReport {
  academicYear: string;
  plans: LapsedPlan[];
  /** Products with installments this year but no entry in coursePricing.ts, so completion can't be judged. */
  productsMissingListPrice: string[];
}
