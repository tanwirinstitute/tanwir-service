import { z } from "zod";

export const lapsedPlanSchema = z.object({
  lineItemId: z.string(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  phone: z.string().nullable(),
  productName: z.string(),
  courseLabel: z.string(),
  semester: z.string(),
  installmentsPaid: z.number(),
  installmentAmount: z.number(),
  amountPaid: z.number(),
  expectedTotal: z.number(),
  lastPaymentOn: z.string(),
  missedPaymentOn: z.string(),
  cancelsOn: z.string(),
  status: z.enum(["at-risk", "cancelled"]),
});
export type LapsedPlan = z.infer<typeof lapsedPlanSchema>;

export const lapsedPlansReportSchema = z.object({
  academicYear: z.string(),
  plans: z.array(lapsedPlanSchema),
  productsMissingListPrice: z.array(z.string()),
});
export type LapsedPlansReport = z.infer<typeof lapsedPlansReportSchema>;
