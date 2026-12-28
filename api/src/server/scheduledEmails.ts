import { FieldValue, Timestamp, type DocumentData, type DocumentReference } from "firebase-admin/firestore";
import { z } from "zod";
import { getDb } from "@/lib/firebase";
import { errorMessage } from "@tanwir/shared/errors";
import { timestampSchema, type FirestoreTimestamp } from "@tanwir/shared/firestore";
import { isRateLimitedResult } from "@tanwir/shared/emailRateLimit";
import {
  emailLayoutSchema,
  audienceSchema,
  historyActorSchema,
  historyRecipientSchema,
  type HistoryActor,
  type HistoryRecipient,
} from "@tanwir/shared/types/email";
import {
  scheduledEmailStatusSchema,
  type CreateScheduledEmailRequest,
  type ScheduledEmail,
  type ScheduledRunResult,
} from "@tanwir/shared/types/scheduledEmail";
import { resolveRecipients } from "./recipients";
import { sendBlastBatch } from "./mailApi";
import { wrapBrandedEmail } from "./emailTemplate";
import { recordEmailSend } from "./emailHistory";

const COLLECTION = "scheduledEmails";
const BATCH_SIZE = 25;
const MAX_ATTEMPTS = 3;
const LOCK_MS = 60_000;
const ACTIVE_STATUSES = ["scheduled", "sending"] as const;
const LISTED_STATUSES = ["scheduled", "sending", "failed"] as const;

const pendingRecipientSchema = z.object({
  email: z.string().min(1),
  name: z.string().nullable(),
  attempts: z.number(),
});
type PendingRecipient = z.infer<typeof pendingRecipientSchema>;

const storedScheduledEmailSchema = z.object({
  subject: z.string(),
  bodyHtml: z.string(),
  layout: emailLayoutSchema,
  audienceLabel: z.string(),
  audience: audienceSchema,
  sendAt: timestampSchema,
  status: scheduledEmailStatusSchema,
  createdBy: historyActorSchema,
  createdAt: timestampSchema.nullish().catch(null),
  totalRecipients: z.number().nullish().catch(null),
  pending: z.array(pendingRecipientSchema).catch([]),
  results: z.array(historyRecipientSchema).catch([]),
  lockedUntil: timestampSchema.nullish().catch(null),
  lastError: z.string().nullish().catch(null),
  historyId: z.string().nullish().catch(null),
});
type StoredScheduledEmail = z.infer<typeof storedScheduledEmailSchema>;

export class ScheduledEmailError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function collection() {
  return getDb().collection(COLLECTION);
}

function parseStored(path: string, data: DocumentData | undefined): StoredScheduledEmail | null {
  const parsed = storedScheduledEmailSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  console.error(`Skipping ${path}, it doesn't match the expected schema:`, parsed.error.issues);
  return null;
}

function toIso(value: FirestoreTimestamp | null | undefined): string | null {
  return value ? value.toDate().toISOString() : null;
}

function toScheduledEmail(id: string, stored: StoredScheduledEmail): ScheduledEmail {
  return {
    id,
    subject: stored.subject,
    bodyHtml: stored.bodyHtml,
    layout: stored.layout,
    audienceLabel: stored.audienceLabel,
    audience: stored.audience,
    sendAt: stored.sendAt.toDate().toISOString(),
    status: stored.status,
    createdBy: stored.createdBy,
    createdAt: toIso(stored.createdAt),
    totalRecipients: stored.totalRecipients ?? null,
    sent: stored.results.filter((r) => r.status === "sent").length,
    failed: stored.results.filter((r) => r.status === "failed").length,
    lastError: stored.lastError ?? null,
    historyId: stored.historyId ?? null,
  };
}

export async function createScheduledEmail(input: CreateScheduledEmailRequest, createdBy: HistoryActor): Promise<ScheduledEmail> {
  const sendAt = new Date(input.sendAt);
  const ref = await collection().add({
    subject: input.subject,
    bodyHtml: input.bodyHtml,
    layout: input.layout,
    audienceLabel: input.audienceLabel,
    audience: input.audience,
    sendAt: Timestamp.fromDate(sendAt),
    status: "scheduled",
    createdBy,
    createdAt: FieldValue.serverTimestamp(),
    totalRecipients: null,
    pending: [],
    results: [],
    lockedUntil: null,
    lastError: null,
    historyId: null,
  });
  const snap = await ref.get();
  const stored = parseStored(ref.path, snap.data());
  if (!stored) throw new Error("The scheduled email could not be read back after saving");
  return toScheduledEmail(ref.id, stored);
}

export async function listScheduledEmails(): Promise<ScheduledEmail[]> {
  const snapshot = await collection().where("status", "in", [...LISTED_STATUSES]).get();
  const emails: ScheduledEmail[] = [];
  for (const doc of snapshot.docs) {
    const stored = parseStored(doc.ref.path, doc.data());
    if (stored) emails.push(toScheduledEmail(doc.id, stored));
  }
  return emails.sort((a, b) => a.sendAt.localeCompare(b.sendAt));
}

export async function cancelScheduledEmail(id: string): Promise<void> {
  const ref = collection().doc(id);
  await getDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ScheduledEmailError("That scheduled email was not found", 404);
    const stored = parseStored(ref.path, snap.data());
    if (stored?.status === "sending") {
      throw new ScheduledEmailError("This email has already started sending and can't be cancelled", 409);
    }
    if (stored?.status === "sent") throw new ScheduledEmailError("This email has already been sent", 409);
    tx.delete(ref);
  });
}

function emptyRun(outcome: ScheduledRunResult["outcome"], scheduledId: string | null = null): ScheduledRunResult {
  return { outcome, scheduledId, sent: 0, failed: 0, remaining: 0, rateLimited: false };
}

async function claimNextDue(now: Date): Promise<{ ref: DocumentReference; stored: StoredScheduledEmail } | null> {
  const snapshot = await collection().where("status", "in", [...ACTIVE_STATUSES]).get();
  const due = snapshot.docs
    .map((doc) => ({ ref: doc.ref, stored: parseStored(doc.ref.path, doc.data()) }))
    .filter((entry): entry is { ref: DocumentReference; stored: StoredScheduledEmail } => entry.stored !== null)
    .filter(({ stored }) => stored.sendAt.toMillis() <= now.getTime())
    .sort((a, b) => {
      if (a.stored.status !== b.stored.status) return a.stored.status === "sending" ? -1 : 1;
      return a.stored.sendAt.toMillis() - b.stored.sendAt.toMillis();
    });

  for (const candidate of due) {
    const claimed = await getDb().runTransaction(async (tx) => {
      const snap = await tx.get(candidate.ref);
      const stored = parseStored(candidate.ref.path, snap.data());
      if (!stored || (stored.status !== "scheduled" && stored.status !== "sending")) return null;
      if (stored.lockedUntil && stored.lockedUntil.toMillis() > now.getTime()) return null;
      tx.update(candidate.ref, { lockedUntil: Timestamp.fromMillis(now.getTime() + LOCK_MS) });
      return stored;
    });
    if (claimed) return { ref: candidate.ref, stored: claimed };
  }
  return null;
}

function dedupeRecipients(recipients: { email: string; name: string | null }[]): PendingRecipient[] {
  const byEmail = new Map<string, PendingRecipient>();
  for (const recipient of recipients) {
    const email = recipient.email.trim();
    const key = email.toLowerCase();
    if (email && !byEmail.has(key)) byEmail.set(key, { email, name: recipient.name, attempts: 0 });
  }
  return Array.from(byEmail.values());
}

async function startSending(ref: DocumentReference, stored: StoredScheduledEmail): Promise<PendingRecipient[] | null> {
  try {
    const pending = dedupeRecipients(await resolveRecipients(stored.audience));
    if (pending.length === 0) {
      await ref.update({ status: "failed", lastError: "No recipients matched this audience", lockedUntil: null });
      return null;
    }
    await ref.update({ status: "sending", totalRecipients: pending.length, pending, results: [], lastError: null });
    return pending;
  } catch (error) {
    console.error(`Failed to resolve recipients for ${ref.path}:`, error);
    await ref.update({ lastError: `Could not load recipients: ${errorMessage(error)}`, lockedUntil: null });
    return null;
  }
}

async function finish(ref: DocumentReference, stored: StoredScheduledEmail, results: HistoryRecipient[]): Promise<void> {
  const historyId = await recordEmailSend({
    createdBy: stored.createdBy,
    subject: stored.subject,
    bodyHtml: stored.bodyHtml,
    layout: stored.layout,
    audienceLabel: `${stored.audienceLabel} (scheduled)`,
    recipients: results,
  });
  await ref.update({ status: "sent", pending: [], results, historyId, lockedUntil: null, lastError: null });
}

export async function runNextScheduledBatch(now = new Date()): Promise<ScheduledRunResult> {
  const claim = await claimNextDue(now);
  if (!claim) return emptyRun("idle");
  const { ref, stored } = claim;

  const pending = stored.status === "scheduled" ? await startSending(ref, stored) : stored.pending;
  if (!pending) return emptyRun("failed", ref.id);

  const results = [...stored.results];
  if (pending.length === 0) {
    await finish(ref, stored, results);
    return emptyRun("completed", ref.id);
  }

  const batch = pending.slice(0, BATCH_SIZE);
  const rest = pending.slice(BATCH_SIZE);
  const retry: PendingRecipient[] = [];
  let sent = 0;
  let failed = 0;
  let rateLimited = false;
  let lastError: string | null = null;

  try {
    const response = await sendBlastBatch({
      recipients: batch.map((r) => ({ email: r.email, name: r.name ?? undefined })),
      subject: stored.subject,
      htmlContent: wrapBrandedEmail(stored.bodyHtml, stored.layout),
    });
    const resultByEmail = new Map(response.results.map((r) => [r.email, r]));
    for (const recipient of batch) {
      const result = resultByEmail.get(recipient.email);
      if (result?.success) {
        sent += 1;
        results.push({ email: recipient.email, name: recipient.name, status: "sent" });
      } else if (result && isRateLimitedResult(result) && recipient.attempts + 1 < MAX_ATTEMPTS) {
        rateLimited = true;
        retry.push({ ...recipient, attempts: recipient.attempts + 1 });
      } else {
        failed += 1;
        results.push({ email: recipient.email, name: recipient.name, status: "failed", error: result?.error || "send failed" });
      }
    }
  } catch (error) {
    console.error(`Scheduled batch for ${ref.path} failed:`, error);
    lastError = `Batch failed, will retry: ${errorMessage(error)}`;
    for (const recipient of batch) {
      if (recipient.attempts + 1 < MAX_ATTEMPTS) {
        retry.push({ ...recipient, attempts: recipient.attempts + 1 });
      } else {
        failed += 1;
        results.push({ email: recipient.email, name: recipient.name, status: "failed", error: errorMessage(error) });
      }
    }
  }

  const remaining = [...retry, ...rest];
  if (remaining.length === 0) {
    await finish(ref, stored, results);
    return { outcome: "completed", scheduledId: ref.id, sent, failed, remaining: 0, rateLimited };
  }

  await ref.update({ status: "sending", pending: remaining, results, lastError, lockedUntil: null });
  return { outcome: "progress", scheduledId: ref.id, sent, failed, remaining: remaining.length, rateLimited: rateLimited || lastError !== null };
}
