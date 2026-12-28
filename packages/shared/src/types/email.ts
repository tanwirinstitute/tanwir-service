import { z } from "zod";

export const recipientSchema = z.object({
  email: z.string(),
  name: z.string().nullable(),
});
export type Recipient = z.infer<typeof recipientSchema>;

export const sectionCatalogEntrySchema = z.object({
  academicYear: z.string(),
  semester: z.string(),
});
export type SectionCatalogEntry = z.infer<typeof sectionCatalogEntrySchema>;

export const courseCatalogEntrySchema = z.object({
  key: z.string(),
  displayName: z.string(),
  academicYear: z.string(),
  productNames: z.array(z.string()),
  semesters: z.array(z.string()).default([]),
});
export type CourseCatalogEntry = z.infer<typeof courseCatalogEntrySchema>;

export const eventCatalogEntrySchema = z.object({
  productId: z.string(),
  productName: z.string(),
  registrations: z.number(),
  lastRegisteredOn: z.string(),
});
export type EventCatalogEntry = z.infer<typeof eventCatalogEntrySchema>;

export const audienceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("all") }),
  z.object({
    type: z.literal("course"),
    productNames: z.array(z.string()).optional(),
    academicYear: z.string().optional(),
    semester: z.string().optional(),
  }),
  z.object({ type: z.literal("event"), productId: z.string() }),
]);
export type Audience = z.infer<typeof audienceSchema>;

export const sendStatusSchema = z.enum(["completed", "partial", "failed"]);
export type SendStatus = z.infer<typeof sendStatusSchema>;

export const historyRecipientSchema = z.object({
  email: z.string(),
  name: z.string().nullable(),
  status: z.enum(["sent", "failed"]),
  error: z.string().optional(),
});
export type HistoryRecipient = z.infer<typeof historyRecipientSchema>;

export const historyActorSchema = z.object({
  uid: z.string(),
  email: z.string().nullable(),
  name: z.string().nullable(),
});
export type HistoryActor = z.infer<typeof historyActorSchema>;

export const emailLayoutSchema = z.enum(["standard", "newsletter"]).default("standard");
export type EmailLayout = z.infer<typeof emailLayoutSchema>;

export const emailSendRecordSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable(),
  createdBy: historyActorSchema,
  subject: z.string(),
  bodyHtml: z.string(),
  layout: emailLayoutSchema,
  audienceLabel: z.string(),
  totalRecipients: z.number(),
  sent: z.number(),
  failed: z.number(),
  status: sendStatusSchema,
  retryOf: z.string().nullable(),
  recipients: z.array(historyRecipientSchema),
  recipientsTruncated: z.boolean(),
});
export type EmailSendRecord = z.infer<typeof emailSendRecordSchema>;

export const emailSendSummarySchema = emailSendRecordSchema
  .omit({ layout: true, bodyHtml: true, recipients: true })
  .extend({ failedRecipients: z.array(historyRecipientSchema) });
export type EmailSendSummary = z.infer<typeof emailSendSummarySchema>;

export const blastRecipientSchema = z.object({
  email: z.string(),
  name: z.string().optional(),
});
export type BlastRecipient = z.infer<typeof blastRecipientSchema>;

export const blastRecipientResultSchema = z.object({
  email: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
  reason: z.string().optional(),
});
export type BlastRecipientResult = z.infer<typeof blastRecipientResultSchema>;

export const blastBatchResultSchema = z.object({
  sent: z.number(),
  failed: z.number(),
  results: z.array(blastRecipientResultSchema),
});
export type BlastBatchResult = z.infer<typeof blastBatchResultSchema>;

export const emailTemplateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  subject: z.string().trim().min(1).max(500),
  bodyHtml: z.string().trim().min(1).max(200000),
  layout: emailLayoutSchema,
});
export type EmailTemplate = z.infer<typeof emailTemplateSchema>;
