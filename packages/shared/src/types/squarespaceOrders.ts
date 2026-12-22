import { z } from "zod";
import { moneySchema } from "./student";

export const squarespaceFormSubmissionFieldSchema = z.object({
  label: z.string(),
  value: z.string(),
});
export type SquarespaceFormSubmissionField = z.infer<typeof squarespaceFormSubmissionFieldSchema>;

export const squarespaceVariantOptionSchema = z.object({
  optionName: z.string(),
  value: z.string(),
});
export type SquarespaceVariantOption = z.infer<typeof squarespaceVariantOptionSchema>;

export const squarespaceLineItemSchema = z.object({
  id: z.string(),
  lineItemType: z.string(),
  productId: z.string(),
  productName: z.string(),
  quantity: z.number(),
  unitPricePaid: moneySchema,
  variantOptions: z.array(squarespaceVariantOptionSchema).nullable(),
  customizations: z.array(squarespaceFormSubmissionFieldSchema).nullable(),
});
export type SquarespaceLineItem = z.infer<typeof squarespaceLineItemSchema>;

export const squarespaceBillingAddressSchema = z.object({
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  phone: z.string().nullish(),
});
export type SquarespaceBillingAddress = z.infer<typeof squarespaceBillingAddressSchema>;

export const squarespaceDiscountLineSchema = z.object({
  discountId: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  amount: moneySchema,
  promoCode: z.string(),
  discountType: z.string(),
});
export type SquarespaceDiscountLine = z.infer<typeof squarespaceDiscountLineSchema>;

export const squarespaceOrderSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  createdOn: z.string(),
  modifiedOn: z.string(),
  customerEmail: z.string(),
  billingAddress: squarespaceBillingAddressSchema.nullish(),
  formSubmission: z.array(squarespaceFormSubmissionFieldSchema).nullish(),
  lineItems: z.array(squarespaceLineItemSchema),
  discountLines: z.array(squarespaceDiscountLineSchema).optional(),
  discountTotal: moneySchema.optional(),
  subtotal: moneySchema.optional(),
  paymentState: z.string().optional(),
});
export type SquarespaceOrder = z.infer<typeof squarespaceOrderSchema>;

export const squarespacePaginationSchema = z.object({
  nextPageUrl: z.string().nullish(),
  hasNextPage: z.boolean().optional(),
});
export type SquarespacePagination = z.infer<typeof squarespacePaginationSchema>;

export const squarespaceOrdersResponseSchema = z.object({
  result: z.array(squarespaceOrderSchema).optional(),
  pagination: squarespacePaginationSchema.optional(),
});

export const squarespaceTransactionsResponseSchema = z.object({
  documents: z
    .array(z.object({ salesOrderId: z.string().nullish(), voided: z.boolean().optional() }))
    .optional(),
  pagination: squarespacePaginationSchema.optional(),
});

export const squarespaceProfileSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  hasAccount: z.boolean().optional(),
  address: z
    .object({
      firstName: z.string().nullish(),
      lastName: z.string().nullish(),
      phone: z.string().nullish(),
    })
    .nullish(),
});
export type SquarespaceProfile = z.infer<typeof squarespaceProfileSchema>;

export const squarespaceProfilesResponseSchema = z.object({
  profiles: z.array(squarespaceProfileSchema).optional(),
  pagination: squarespacePaginationSchema.optional(),
});

export const squarespaceProductSchema = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string(),
  tags: z.array(z.string()).nullish(),
  isVisible: z.boolean().optional(),
  createdOn: z.string().optional(),
});
export type SquarespaceProduct = z.infer<typeof squarespaceProductSchema>;

export const squarespaceProductsResponseSchema = z.object({
  products: z.array(squarespaceProductSchema).optional(),
});
