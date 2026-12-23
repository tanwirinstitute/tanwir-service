import type { BlastRecipientResult } from "./types/email";

export const GMAIL_SENDS_PER_MINUTE = 50;
export const GMAIL_RATE_WINDOW_MS = 60_000;

const RATE_LIMIT_REASONS: ReadonlySet<string> = new Set(["rateLimitExceeded", "userRateLimitExceeded", "http_429"]);

export function isRateLimitedResult(result: BlastRecipientResult): boolean {
  if (result.success) return false;
  if (result.reason && RATE_LIMIT_REASONS.has(result.reason)) return true;
  return /rateLimitExceeded|Gmail 429/.test(result.error ?? "");
}
