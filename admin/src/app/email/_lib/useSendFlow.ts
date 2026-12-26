"use client";

import { useCallback, useEffect, useReducer } from "react";
import { errorMessage } from "@tanwir/shared/errors";
import type { Audience, Recipient } from "@tanwir/shared/types/email";
import { recordSend, scheduleEmail, sendBlastBatch, type EmailContent } from "./emailApi";
import { runBlast, sleep } from "./runBlast";
import {
  buildHistoryRecipients,
  initialSendState,
  sendReducer,
  validateSendAt,
  type DeliveryMode,
} from "./sendFlow";

export interface SendFlowInput {
  content: EmailContent;
  recipients: Recipient[] | null;
  audience: Audience | null;
  audienceLabel: string;
}

async function recordHistory(
  content: EmailContent,
  audienceLabel: string,
  recipients: Recipient[],
  failures: Parameters<typeof buildHistoryRecipients>[1]
): Promise<boolean> {
  try {
    await recordSend({ ...content, audienceLabel, recipients: buildHistoryRecipients(recipients, failures) });
    return true;
  } catch (err) {
    console.error("Failed to record send to history:", err);
    return false;
  }
}

export function useSendFlow({ content, recipients, audience, audienceLabel }: SendFlowInput) {
  const [state, dispatch] = useReducer(sendReducer, undefined, () => initialSendState(new Date()));
  const sending = state.phase === "sending";

  useEffect(() => {
    if (!sending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  const open = useCallback(() => dispatch({ type: "open", recipientCount: recipients?.length ?? 0 }), [recipients]);
  const cancel = useCallback(() => dispatch({ type: "cancel" }), []);
  const setMode = useCallback((mode: DeliveryMode) => dispatch({ type: "setMode", mode }), []);
  const setScheduleAt = useCallback((value: string) => dispatch({ type: "setScheduleAt", value }), []);
  const reset = useCallback(() => dispatch({ type: "reset", now: new Date() }), []);

  const sendNow = useCallback(async () => {
    const list = recipients ?? [];
    const progress = await runBlast({
      recipients: list,
      sendBatch: (batch) => sendBlastBatch(content, batch),
      onProgress: (next) => dispatch({ type: "progress", progress: next }),
      sleep,
      now: Date.now,
    });
    const historySaved = await recordHistory(content, audienceLabel, list, progress.failures);
    dispatch({ type: "sent", progress, historySaved });
  }, [recipients, content, audienceLabel]);

  const scheduleAt = state.phase === "confirming" ? state.draft.scheduleAt : null;
  const schedule = useCallback(async () => {
    if (scheduleAt === null || !audience) return;
    const checked = validateSendAt(scheduleAt, Date.now());
    if ("error" in checked) {
      dispatch({ type: "scheduleFailed", error: checked.error });
      return;
    }
    dispatch({ type: "scheduleStarted" });
    try {
      const scheduled = await scheduleEmail({
        ...content,
        audienceLabel,
        audience,
        sendAt: checked.sendAt.toISOString(),
      });
      dispatch({ type: "scheduled", at: scheduled.sendAt });
    } catch (err) {
      dispatch({ type: "scheduleFailed", error: errorMessage(err) });
    }
  }, [scheduleAt, audience, content, audienceLabel]);

  return { state, open, cancel, setMode, setScheduleAt, sendNow, schedule, reset };
}

export type SendFlowModel = ReturnType<typeof useSendFlow>;
