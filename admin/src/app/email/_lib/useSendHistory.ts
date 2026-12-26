"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "@tanwir/shared/errors";
import type { EmailSendSummary } from "@tanwir/shared/types/email";
import { useListStore } from "@/lib/listStore";
import { historyStore, retrySend, type RetryResult } from "./emailApi";

export type RetryState =
  | { phase: "confirm"; target: EmailSendSummary; error: string | null }
  | { phase: "retrying"; target: EmailSendSummary }
  | { phase: "done"; target: EmailSendSummary; result: RetryResult };

const reload = () => historyStore.reload({ clearDataOnError: true });

export function useSendHistory() {
  const { data: sends, loading, error } = useListStore<EmailSendSummary[]>(historyStore);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [retry, setRetry] = useState<RetryState | null>(null);

  const toggle = useCallback((id: string) => setExpanded((current) => (current === id ? null : id)), []);
  const openRetry = useCallback((target: EmailSendSummary) => setRetry({ phase: "confirm", target, error: null }), []);
  const closeRetry = useCallback(() => setRetry(null), []);

  const target = retry?.target ?? null;
  const runRetry = useCallback(async () => {
    if (!target) return;
    setRetry({ phase: "retrying", target });
    try {
      const result = await retrySend(target.id);
      setRetry({ phase: "done", target, result });
      await reload();
    } catch (err) {
      setRetry({ phase: "confirm", target, error: errorMessage(err) });
    }
  }, [target]);

  return { sends, loading, error, refresh: reload, expanded, toggle, retry, openRetry, closeRetry, runRetry };
}
