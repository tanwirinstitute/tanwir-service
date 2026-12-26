import { toDateTimeInputValue } from "@/lib/format";
import type { BlastRecipientResult, HistoryRecipient, Recipient } from "@tanwir/shared/types/email";
import type { BlastProgress } from "./runBlast";

export type DeliveryMode = "now" | "later";

export interface DeliveryDraft {
  mode: DeliveryMode;
  scheduleAt: string;
}

export type SendState =
  | { phase: "idle"; draft: DeliveryDraft; error: string | null }
  | { phase: "confirming"; draft: DeliveryDraft; scheduling: boolean; scheduleError: string | null }
  | { phase: "sending"; progress: BlastProgress }
  | { phase: "scheduled"; at: string }
  | { phase: "done"; progress: BlastProgress; historySaved: boolean };

export type SendAction =
  | { type: "open"; recipientCount: number }
  | { type: "cancel" }
  | { type: "setMode"; mode: DeliveryMode }
  | { type: "setScheduleAt"; value: string }
  | { type: "scheduleStarted" }
  | { type: "scheduleFailed"; error: string }
  | { type: "scheduled"; at: string }
  | { type: "progress"; progress: BlastProgress }
  | { type: "sent"; progress: BlastProgress; historySaved: boolean }
  | { type: "reset"; now: Date };

export const NO_RECIPIENTS_ERROR = "No recipients match this audience — nothing to send.";

export function nextFullHour(now: Date): string {
  const date = new Date(now);
  date.setHours(date.getHours() + 1, 0, 0, 0);
  return toDateTimeInputValue(date);
}

export function initialSendState(now: Date): SendState {
  return { phase: "idle", draft: { mode: "now", scheduleAt: nextFullHour(now) }, error: null };
}

export function sendReducer(state: SendState, action: SendAction): SendState {
  switch (action.type) {
    case "open":
      if (state.phase !== "idle") return state;
      return action.recipientCount > 0
        ? { phase: "confirming", draft: state.draft, scheduling: false, scheduleError: null }
        : { ...state, error: NO_RECIPIENTS_ERROR };
    case "cancel":
      return state.phase === "confirming" ? { phase: "idle", draft: state.draft, error: null } : state;
    case "setMode":
      return state.phase === "confirming" ? { ...state, draft: { ...state.draft, mode: action.mode } } : state;
    case "setScheduleAt":
      return state.phase === "confirming" ? { ...state, draft: { ...state.draft, scheduleAt: action.value } } : state;
    case "scheduleStarted":
      return state.phase === "confirming" ? { ...state, scheduling: true, scheduleError: null } : state;
    case "scheduleFailed":
      return state.phase === "confirming" ? { ...state, scheduling: false, scheduleError: action.error } : state;
    case "scheduled":
      return { phase: "scheduled", at: action.at };
    case "progress":
      return state.phase === "confirming" || state.phase === "sending" ? { phase: "sending", progress: action.progress } : state;
    case "sent":
      return { phase: "done", progress: action.progress, historySaved: action.historySaved };
    case "reset":
      return initialSendState(action.now);
  }
}

export function validateSendAt(value: string, now: number): { sendAt: Date } | { error: string } {
  const sendAt = new Date(value);
  if (Number.isNaN(sendAt.getTime())) return { error: "Pick a date and time" };
  if (sendAt.getTime() < now) return { error: "Pick a time in the future" };
  return { sendAt };
}

export function buildHistoryRecipients(
  recipients: readonly Recipient[],
  failures: readonly BlastRecipientResult[]
): HistoryRecipient[] {
  const errorByEmail = new Map(failures.map((f) => [f.email, f.error]));
  return recipients.map((r) =>
    errorByEmail.has(r.email)
      ? { email: r.email, name: r.name, status: "failed", error: errorByEmail.get(r.email) || "send failed" }
      : { email: r.email, name: r.name, status: "sent" }
  );
}
