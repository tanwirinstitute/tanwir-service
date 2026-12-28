import { z } from "zod";
import { audienceSchema, emailLayoutSchema, historyActorSchema, type Audience } from "./email";

export const SCHEDULED_EMAIL_STATUSES = ["scheduled", "sending", "sent", "failed"] as const;
export const scheduledEmailStatusSchema = z.enum(SCHEDULED_EMAIL_STATUSES);
export type ScheduledEmailStatus = z.infer<typeof scheduledEmailStatusSchema>;

export const MAX_SCHEDULE_AHEAD_MS = 180 * 24 * 60 * 60 * 1000;

export function audienceHasFilter(audience: Audience): boolean {
  if (audience.type === "course") {
    return Boolean((audience.productNames && audience.productNames.length > 0) || audience.academicYear || audience.semester);
  }
  if (audience.type === "event") return audience.productId.length > 0;
  return true;
}

const requiredText = (field: string) => z.string({ error: `${field} is required` }).trim().min(1, `${field} is required`);

export const createScheduledEmailRequestSchema = z.object({
  subject: requiredText("subject"),
  bodyHtml: requiredText("bodyHtml"),
  layout: emailLayoutSchema,
  audienceLabel: requiredText("audienceLabel"),
  audience: audienceSchema.refine(audienceHasFilter, "Invalid audience"),
  sendAt: z.iso.datetime({ offset: true, error: "sendAt must be an ISO date and time" }),
});
export type CreateScheduledEmailRequest = z.infer<typeof createScheduledEmailRequestSchema>;

export const scheduledEmailSchema = z.object({
  id: z.string(),
  subject: z.string(),
  bodyHtml: z.string(),
  layout: emailLayoutSchema,
  audienceLabel: z.string(),
  audience: audienceSchema,
  sendAt: z.string(),
  status: scheduledEmailStatusSchema,
  createdBy: historyActorSchema,
  createdAt: z.string().nullable(),
  totalRecipients: z.number().nullable(),
  sent: z.number(),
  failed: z.number(),
  lastError: z.string().nullable(),
  historyId: z.string().nullable(),
});
export type ScheduledEmail = z.infer<typeof scheduledEmailSchema>;

export const scheduledRunResultSchema = z.object({
  outcome: z.enum(["idle", "busy", "progress", "completed", "failed"]),
  scheduledId: z.string().nullable(),
  sent: z.number(),
  failed: z.number(),
  remaining: z.number(),
  rateLimited: z.boolean(),
});
export type ScheduledRunResult = z.infer<typeof scheduledRunResultSchema>;
