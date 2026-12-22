import { z } from "zod";
import { timestampSchema } from "../firestore";

export const moneySchema = z.object({ currency: z.string(), value: z.string() });
export type Money = z.infer<typeof moneySchema>;

export const SEMESTERS = ["Fall", "Spring", "Summer", "Full Year"] as const;
export const semesterSchema = z.enum(SEMESTERS);
export type Semester = z.infer<typeof semesterSchema>;

export const studentRecordSchema = z.object({
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  phone: z.string().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type StudentRecord = z.infer<typeof studentRecordSchema>;

export const courseDiscountLineSchema = z.object({
  discountId: z.string(),
  name: z.string(),
  amount: moneySchema,
  promoCode: z.string(),
  discountType: z.string(),
});
export type CourseDiscountLine = z.infer<typeof courseDiscountLineSchema>;

export const materialsPickupEntrySchema = z.object({
  pickedUp: z.boolean(),
  pickedUpAt: timestampSchema.nullable(),
});
export type MaterialsPickupEntry = z.infer<typeof materialsPickupEntrySchema>;

export const courseRecordSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  lineItemId: z.string(),
  productId: z.string(),
  productName: z.string(),
  lineItemType: z.string(),
  quantity: z.number(),
  pricePaid: moneySchema,
  purchasedOn: z.string(),
  semester: semesterSchema,
  academicYear: z.string(),
  gender: z.string().nullable(),
  studentType: z.string().nullable(),
  variantOptions: z.record(z.string(), z.string()),
  formResponses: z.record(z.string(), z.string()),
  discountLines: z.array(courseDiscountLineSchema).optional(),
  syncedAt: timestampSchema,
  materialsPickup: z.partialRecord(semesterSchema, materialsPickupEntrySchema).optional(),
  materialsPickedUp: z.boolean().optional(),
  materialsPickedUpAt: timestampSchema.nullable().optional(),
});
export type CourseRecord = z.infer<typeof courseRecordSchema>;

const firestoreIdSchema = z
  .string()
  .min(1)
  .refine((id) => !id.includes("/"), "must not contain /");

export const pickupRequestSchema = z.object({
  studentId: firestoreIdSchema,
  courseId: firestoreIdSchema,
  semester: semesterSchema,
  pickedUp: z.boolean(),
});
export type PickupRequest = z.infer<typeof pickupRequestSchema>;
