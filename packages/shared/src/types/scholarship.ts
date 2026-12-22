import { z } from "zod";
import { timestampSchema, wireOpSchema, wireTimestampSchema } from "../firestore";

const text = z.string().nullish();

export const scholarshipRecordSchema = z.object({
  firstName: text,
  lastName: text,
  email: text,
  phone: text,
  age: z.union([z.number(), z.string()]).nullish(),
  gender: text,
  employment: text,
  course: text,
  form: text,
  status: text,
  need: text,
  zakat: text,
  consented: z.union([z.string(), z.boolean()]).nullish(),
  consentedAt: timestampSchema.nullish(),
  details: text,
  reason: text,
  interest: text,
  comments: text,
  submittedAt: z.union([timestampSchema, z.string()]).nullish(),
  reviewDate: timestampSchema.nullish(),
  reviewedBy: text,
  consentEmailSentAt: timestampSchema.nullish(),
});
export type ScholarshipRecord = z.infer<typeof scholarshipRecordSchema>;

export const SCHOLARSHIP_TEXT_KEYS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "age",
  "gender",
  "employment",
  "details",
  "course",
  "need",
  "reviewedBy",
  "reason",
  "interest",
  "comments",
] as const;
export type ScholarshipTextKey = (typeof SCHOLARSHIP_TEXT_KEYS)[number];

const editableText = z.union([z.string(), z.number()]).nullable().optional();

export const scholarshipPatchSchema = z
  .strictObject({
    firstName: editableText,
    lastName: editableText,
    email: editableText,
    phone: editableText,
    age: editableText,
    gender: editableText,
    employment: editableText,
    details: editableText,
    course: editableText,
    need: editableText,
    reviewedBy: editableText,
    reason: editableText,
    interest: editableText,
    comments: editableText,
    status: z.string().nullable().optional(),
    zakat: z.string().nullable().optional(),
    reviewDate: wireTimestampSchema.nullable().optional(),
    consented: z.union([z.string(), wireOpSchema]).optional(),
    consentedAt: wireOpSchema.optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, "body must be an object of changed fields");
export type ScholarshipPatch = z.infer<typeof scholarshipPatchSchema>;
