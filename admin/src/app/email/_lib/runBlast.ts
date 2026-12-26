import { errorMessage } from "@tanwir/shared/errors";
import { GMAIL_RATE_WINDOW_MS, GMAIL_SENDS_PER_MINUTE, isRateLimitedResult } from "@tanwir/shared/emailRateLimit";
import type { BlastBatchResult, BlastRecipientResult, Recipient } from "@tanwir/shared/types/email";

export const BATCH_SIZE = 25;
export const MAX_ATTEMPTS = 3;

export interface BlastProgress {
  total: number;
  sent: number;
  failed: number;
  failures: BlastRecipientResult[];
  resumeAt: number | null;
}

export interface RunBlastOptions {
  recipients: readonly Recipient[];
  sendBatch: (batch: Recipient[]) => Promise<BlastBatchResult>;
  onProgress: (progress: BlastProgress) => void;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  batchSize?: number;
  maxAttempts?: number;
}

interface QueuedRecipient {
  recipient: Recipient;
  attempts: number;
}

export function waitForCapacity(sendLog: readonly number[], count: number, now: number): number {
  const recent = sendLog.filter((t) => t > now - GMAIL_RATE_WINDOW_MS).sort((a, b) => a - b);
  const excess = recent.length + count - GMAIL_SENDS_PER_MINUTE;
  if (excess <= 0) return 0;
  return recent[excess - 1] + GMAIL_RATE_WINDOW_MS - now;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runBlast({
  recipients,
  sendBatch,
  onProgress,
  sleep: wait,
  now,
  batchSize = BATCH_SIZE,
  maxAttempts = MAX_ATTEMPTS,
}: RunBlastOptions): Promise<BlastProgress> {
  const progress: BlastProgress = { total: recipients.length, sent: 0, failed: 0, failures: [], resumeAt: null };
  const emit = () => onProgress({ ...progress, failures: [...progress.failures] });
  emit();

  const queue: QueuedRecipient[] = recipients.map((recipient) => ({ recipient, attempts: 0 }));
  const sendLog: number[] = [];
  let cooldownUntil = 0;

  const pause = async (until: number) => {
    progress.resumeAt = until;
    emit();
    await wait(until - now());
    progress.resumeAt = null;
    emit();
  };

  while (queue.length > 0) {
    const batch = queue.splice(0, batchSize);
    const startAt = now();
    const resumeAt = Math.max(cooldownUntil, startAt + waitForCapacity(sendLog, batch.length, startAt));
    if (resumeAt > startAt) await pause(resumeAt);

    const byEmail = new Map(batch.map((item) => [item.recipient.email, item]));
    try {
      const data = await sendBatch(batch.map((item) => item.recipient));
      const finishedAt = now();
      sendLog.push(...batch.map(() => finishedAt));
      const retry: QueuedRecipient[] = [];
      for (const result of data.results) {
        const item = byEmail.get(result.email);
        if (result.success) {
          progress.sent += 1;
        } else if (item && isRateLimitedResult(result) && item.attempts + 1 < maxAttempts) {
          retry.push({ recipient: item.recipient, attempts: item.attempts + 1 });
        } else {
          progress.failed += 1;
          progress.failures.push(result);
        }
      }
      if (retry.length > 0) {
        cooldownUntil = finishedAt + GMAIL_RATE_WINDOW_MS;
        queue.unshift(...retry);
      }
    } catch (err) {
      sendLog.push(...batch.map(() => now()));
      progress.failed += batch.length;
      progress.failures.push(
        ...batch.map((item) => ({ email: item.recipient.email, success: false, error: errorMessage(err) }))
      );
    }
    emit();
  }

  return { ...progress, failures: [...progress.failures] };
}
