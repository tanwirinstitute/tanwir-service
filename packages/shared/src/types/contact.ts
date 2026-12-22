import { z } from "zod";
import { timestampSchema } from "../firestore";

export const CONTACT_SOURCES = ["student", "student_legacy", "mailchimp", "event", "donor"] as const;
export const contactSourceSchema = z.enum(CONTACT_SOURCES);
export type ContactSource = z.infer<typeof contactSourceSchema>;

export const contactSourceEntrySchema = z.object({
  source: contactSourceSchema,
  sourceId: z.string(),
  syncedAt: timestampSchema,
});
export type ContactSourceEntry = z.infer<typeof contactSourceEntrySchema>;

export const contactRecordSchema = z.object({
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  phone: z.string().nullable(),
  sources: z.array(contactSourceEntrySchema),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type ContactRecord = z.infer<typeof contactRecordSchema>;
