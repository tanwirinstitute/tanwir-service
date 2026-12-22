import { z } from "zod";
import { timestampSchema } from "../firestore";
import { moneySchema } from "./student";

export const eventRegistrationRecordSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  lineItemId: z.string(),
  productId: z.string(),
  productName: z.string(),
  lineItemType: z.string(),
  quantity: z.number(),
  pricePaid: moneySchema,
  registeredOn: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  phone: z.string().nullable(),
  attending: z.number(),
  matchedBy: z.enum(["tag", "legacy"]),
  formResponses: z.record(z.string(), z.string()),
  syncedAt: timestampSchema,
});
export type EventRegistrationRecord = z.infer<typeof eventRegistrationRecordSchema>;
