import { z } from "zod";
import {
  blastBatchResultSchema,
  emailTemplateSchema,
  type EmailTemplate,
  emailSendSummarySchema,
  recipientSchema,
  type Audience,
  type BlastBatchResult,
  type HistoryRecipient,
  type Recipient,
} from "@tanwir/shared/types/email";
import { scheduledEmailSchema, type ScheduledEmail } from "@tanwir/shared/types/scheduledEmail";
import { apiRequest, emptyResponseSchema } from "@/lib/tanwirApiClient";
import { createListStore } from "@/lib/listStore";

const recipientsResponseSchema = z.object({ recipients: z.array(recipientSchema) });
const scheduleResponseSchema = z.object({ scheduled: scheduledEmailSchema });
const scheduledListResponseSchema = z.object({ scheduled: z.array(scheduledEmailSchema) });
const historyResponseSchema = z.object({ sends: z.array(emailSendSummarySchema) });
const retryResultSchema = z.object({
  sendId: z.string(),
  sent: z.number(),
  failed: z.number(),
  attempted: z.number(),
});
export type RetryResult = z.infer<typeof retryResultSchema>;

export interface EmailContent {
  subject: string;
  bodyHtml: string;
}

const post = (body: object): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export async function fetchRecipients(audience: Audience): Promise<Recipient[]> {
  return (await apiRequest("/api/email/recipients", recipientsResponseSchema, post({ audience }))).recipients;
}

export async function sendTestEmail(content: EmailContent): Promise<void> {
  await apiRequest("/api/email/send-test", emptyResponseSchema, post(content));
}

export function sendBlastBatch(content: EmailContent, recipients: Recipient[]): Promise<BlastBatchResult> {
  return apiRequest("/api/email/send-blast", blastBatchResultSchema, post({ ...content, recipients }));
}

export async function recordSend(
  content: EmailContent & { audienceLabel: string; recipients: HistoryRecipient[] }
): Promise<void> {
  await apiRequest("/api/email/history", emptyResponseSchema, post(content));
}

export async function scheduleEmail(
  content: EmailContent & { audienceLabel: string; audience: Audience; sendAt: string }
): Promise<ScheduledEmail> {
  return (await apiRequest("/api/email/scheduled", scheduleResponseSchema, post(content))).scheduled;
}

export async function cancelScheduledEmail(id: string): Promise<void> {
  await apiRequest(`/api/email/scheduled/${encodeURIComponent(id)}`, emptyResponseSchema, { method: "DELETE" });
}

export function retrySend(sendId: string): Promise<RetryResult> {
  return apiRequest("/api/email/retry", retryResultSchema, post({ sendId }));
}

const SENDING_POLL_MS = 20_000;

export const scheduledStore = createListStore(
  async () => (await apiRequest("/api/email/scheduled", scheduledListResponseSchema)).scheduled,
  {
    pollWhile: (scheduled) => scheduled.some((email) => email.status === "sending"),
    pollMs: SENDING_POLL_MS,
  }
);

export const historyStore = createListStore(async () => (await apiRequest("/api/email/history", historyResponseSchema)).sends);

const templatesResponse = z.object({ templates: z.array(emailTemplateSchema) });

export const templateStore = createListStore(
  async () => (await apiRequest("/api/email/templates", templatesResponse)).templates
);

export async function saveTemplate(template: EmailTemplate, overwrite: boolean) {
  await apiRequest("/api/email/templates", emptyResponseSchema, post({ ...template, overwrite }));
}
