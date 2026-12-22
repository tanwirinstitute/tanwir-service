import { z } from "zod";
import { jsonValueSchema } from "@tanwir/shared/firestore";

export interface SquarespaceAnyOrderCriteria {
  type: "ANY_ORDER";
}

export interface SquarespacePercentageTemplate {
  type: "PERCENTAGE";
  percentage: string;
}

export interface SquarespacePromoCodeTrigger {
  type: "CODE";
  promoCode: string;
}

export interface SquarespacePaymentPlanOptions {
  type: "NONE" | "ALL_PAYMENTS";
}

export interface SquarespaceSubscriptionOptions {
  type: "EXCLUDED" | "ALL_PAYMENTS" | "LIMITED_PAYMENTS";
}

export interface SquarespaceCreateDiscountRequest {
  name: string;
  criteria: SquarespaceAnyOrderCriteria;
  template: SquarespacePercentageTemplate;
  trigger: SquarespacePromoCodeTrigger;
  validFrom: string;
  validTo?: string;
  isLimitedUses?: boolean;
  maxUsesAllowed?: number;
  isOncePerCustomer?: boolean;
  paymentPlanOptions?: SquarespacePaymentPlanOptions;
  subscriptionOptions?: SquarespaceSubscriptionOptions;
}

export const squarespaceDiscountSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["ACTIVE", "SCHEDULED", "EXPIRED"]),
  numberOfUses: z.number(),
  validFrom: z.string(),
  validTo: z.string().nullish(),
  websiteId: z.string(),
});
export type SquarespaceDiscount = z.infer<typeof squarespaceDiscountSchema>;

export const squarespaceDiscountResponseSchema = z.object({
  discount: squarespaceDiscountSchema,
});

export const squarespaceErrorPayloadSchema = z.object({
  type: z.string().optional(),
  subtype: z.string().optional(),
  message: z.string().optional(),
  contextId: z.string().optional(),
  details: jsonValueSchema.optional(),
});
export type SquarespaceErrorPayload = z.infer<typeof squarespaceErrorPayloadSchema>;
