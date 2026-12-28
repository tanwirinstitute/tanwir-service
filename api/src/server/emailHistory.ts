import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { z } from "zod";
import { getDb } from "@/lib/firebase";
import { timestampSchema, type FirestoreTimestamp } from "@tanwir/shared/firestore";
import {
  emailLayoutSchema,
  sendStatusSchema,
  type EmailSendRecord,
  type EmailSendSummary,
  type HistoryActor,
  type HistoryRecipient,
  type SendStatus,
} from "@tanwir/shared/types/email";
export type { EmailSendRecord, EmailSendSummary, HistoryActor, HistoryRecipient, SendStatus };

const COLLECTION = "emailSends";

const MAX_STORED_RECIPIENTS = 4000;

export interface RecordSendInput {
  createdBy: HistoryActor;
  subject: string;
  bodyHtml: string;
  layout: EmailSendRecord["layout"];
  audienceLabel: string;
  recipients: HistoryRecipient[];
  retryOf?: string | null;
}

function deriveStatus(sent: number, failed: number): SendStatus {
  if (failed === 0) return "completed";
  if (sent === 0) return "failed";
  return "partial";
}

const storedRecipientSchema = z.object({
  email: z.string().min(1),
  name: z.string().nullish(),
  status: z.string().nullish(),
  error: z.string().nullish(),
});
type StoredRecipient = z.infer<typeof storedRecipientSchema>;

const storedSendSchema = z.object({
  createdAt: timestampSchema.nullish().catch(null),
  createdBy: z
    .object({
      uid: z.string().catch(""),
      email: z.string().nullish().catch(null),
      name: z.string().nullish().catch(null),
    })
    .catch({ uid: "", email: null, name: null }),
  subject: z.string().catch(""),
  bodyHtml: z.string().catch(""),
  layout: emailLayoutSchema,
  audienceLabel: z.string().catch(""),
  totalRecipients: z.number().nullish().catch(null),
  sent: z.number().nullish().catch(null),
  failed: z.number().nullish().catch(null),
  status: sendStatusSchema.nullish().catch(null),
  retryOf: z.string().nullish().catch(null),
  recipients: z.array(storedRecipientSchema.nullable().catch(null)).catch([]),
  recipientsTruncated: z.boolean().catch(false),
});

function toIso(value: FirestoreTimestamp | null | undefined): string | null {
  return value ? value.toDate().toISOString() : null;
}

function normalizeRecipient(raw: StoredRecipient | HistoryRecipient | null): HistoryRecipient | null {
  if (!raw || !raw.email) return null;
  const status = raw.status === "failed" ? "failed" : "sent";
  const recipient: HistoryRecipient = { email: raw.email, name: raw.name || null, status };
  if (status === "failed" && raw.error) recipient.error = raw.error;
  return recipient;
}

export async function recordEmailSend(input: RecordSendInput): Promise<string> {
  const recipients = input.recipients
    .map(normalizeRecipient)
    .filter((r): r is HistoryRecipient => r !== null);

  const totalRecipients = recipients.length;
  const stored = recipients.slice(0, MAX_STORED_RECIPIENTS);
  const sent = recipients.filter((r) => r.status === "sent").length;
  const failed = totalRecipients - sent;

  const doc = await getDb()
    .collection(COLLECTION)
    .add({
      createdAt: FieldValue.serverTimestamp(),
      createdBy: input.createdBy,
      subject: input.subject,
      bodyHtml: input.bodyHtml,
      layout: input.layout,
      audienceLabel: input.audienceLabel,
      totalRecipients,
      sent,
      failed,
      status: deriveStatus(sent, failed),
      retryOf: input.retryOf ?? null,
      recipients: stored,
      recipientsTruncated: stored.length < totalRecipients,
    });

  return doc.id;
}

function mapRecord(id: string, data: DocumentData | undefined): EmailSendRecord {
  const stored = storedSendSchema.parse(data ?? {});
  const recipients = stored.recipients.map(normalizeRecipient).filter((r): r is HistoryRecipient => r !== null);
  const sent = stored.sent ?? recipients.filter((r) => r.status === "sent").length;
  const failed = stored.failed ?? recipients.filter((r) => r.status === "failed").length;
  return {
    id,
    createdAt: toIso(stored.createdAt),
    createdBy: {
      uid: stored.createdBy.uid,
      email: stored.createdBy.email ?? null,
      name: stored.createdBy.name ?? null,
    },
    subject: stored.subject,
    bodyHtml: stored.bodyHtml,
    layout: stored.layout,
    audienceLabel: stored.audienceLabel,
    totalRecipients: stored.totalRecipients ?? recipients.length,
    sent,
    failed,
    status: stored.status ?? deriveStatus(sent, failed),
    retryOf: stored.retryOf ?? null,
    recipients,
    recipientsTruncated: stored.recipientsTruncated,
  };
}

export async function listEmailSends(limit = 30): Promise<EmailSendSummary[]> {
  const snapshot = await getDb().collection(COLLECTION).orderBy("createdAt", "desc").limit(limit).get();

  return snapshot.docs.map((doc) => {
    const record = mapRecord(doc.id, doc.data());
    return {
      id: record.id,
      createdAt: record.createdAt,
      createdBy: record.createdBy,
      subject: record.subject,
      audienceLabel: record.audienceLabel,
      totalRecipients: record.totalRecipients,
      sent: record.sent,
      failed: record.failed,
      status: record.status,
      retryOf: record.retryOf,
      failedRecipients: record.recipients.filter((r) => r.status === "failed"),
      recipientsTruncated: record.recipientsTruncated,
    };
  });
}

export async function getEmailSend(id: string): Promise<EmailSendRecord | null> {
  const doc = await getDb().collection(COLLECTION).doc(id).get();
  if (!doc.exists) return null;
  return mapRecord(doc.id, doc.data());
}
