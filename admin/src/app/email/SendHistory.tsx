"use client";

import { useCallback, useState } from "react";
import { z } from "zod";
import { emailSendSummarySchema, type EmailSendSummary } from "@tanwir/shared/types/email";
import { errorMessage } from "@tanwir/shared/errors";
import { apiRequest } from "@/lib/tanwirApiClient";
import { createListStore, useListStore } from "@/lib/listStore";
import {
  Alert,
  Button,
  EmptyState,
  ErrorState,
  Hint,
  Label,
  Loading,
} from "@/components/ui";

type SendSummary = EmailSendSummary;

const historyResponseSchema = z.object({ sends: z.array(emailSendSummarySchema) });

const retryResultSchema = z.object({
  sendId: z.string(),
  sent: z.number(),
  failed: z.number(),
  attempted: z.number(),
});
type RetryResult = z.infer<typeof retryResultSchema>;

const historyStore = createListStore(async () => (await apiRequest("/api/email/history", historyResponseSchema)).sends);
const load = () => historyStore.reload({ clearDataOnError: true });

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function SendHistory({ refreshKey }: { refreshKey: number }) {
  const { data: sends, loading, error } = useListStore<SendSummary[]>(historyStore, refreshKey);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [retryTarget, setRetryTarget] = useState<SendSummary | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retryResult, setRetryResult] = useState<RetryResult | null>(null);

  const runRetry = useCallback(async () => {
    if (!retryTarget) return;
    setRetrying(true);
    setRetryError(null);
    try {
      const data = await apiRequest("/api/email/retry", retryResultSchema, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sendId: retryTarget.id }),
      });
      setRetryResult(data);
      await load();
    } catch (err) {
      setRetryError(errorMessage(err));
    } finally {
      setRetrying(false);
    }
  }, [retryTarget]);

  const closeRetry = useCallback(() => {
    setRetryTarget(null);
    setRetryError(null);
    setRetryResult(null);
    setRetrying(false);
  }, []);

  return (
    <div className="ec-panel ec-history">
      <div className="ec-history-head">
        <Label>Recent sends</Label>
        <Button size="sm" onClick={load} loading={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {loading && !sends && <Loading>Loading history…</Loading>}
      {error && (
        <ErrorState
          title="Couldn't load send history"
          action={
            <Button block onClick={load} loading={loading}>
              Try again
            </Button>
          }
        >
          {error}
        </ErrorState>
      )}
      {!loading && !error && sends && sends.length === 0 && (
        <EmptyState title="No sends yet">Blasts you send from the Compose tab will show up here.</EmptyState>
      )}

      {sends && sends.length > 0 && (
        <ul className="ec-history-list">
          {sends.map((s) => {
            const isOpen = expanded === s.id;
            return (
              <li key={s.id} className="ec-history-item">
                <button
                  type="button"
                  className="ec-history-row"
                  onClick={() => setExpanded(isOpen ? null : s.id)}
                  aria-expanded={isOpen}
                >
                  <span className="ec-history-main">
                    <span className="ec-history-subject">{s.subject || "(no subject)"}</span>
                    <span className="ec-history-meta">
                      {formatWhen(s.createdAt)} · {s.audienceLabel}
                      {s.retryOf ? " · retry" : ""}
                      {s.createdBy.email ? ` · ${s.createdBy.email}` : ""}
                    </span>
                  </span>
                  <span className="ec-history-counts">
                    <span className="ec-badge ec-badge-ok">{s.sent} sent</span>
                    {s.failed > 0 && <span className="ec-badge ec-badge-fail">{s.failed} failed</span>}
                  </span>
                </button>

                {isOpen && (
                  <div className="ec-history-detail">
                    <Hint>
                      {s.sent} of {s.totalRecipients} delivered
                      {s.recipientsTruncated ? " · recipient list was truncated when stored" : ""}.
                    </Hint>

                    {s.failed > 0 ? (
                      <>
                        <p className="ec-failures-title">Failed recipients</p>
                        <ul className="ec-history-failures">
                          {s.failedRecipients.map((r) => (
                            <li key={r.email}>
                              <span className="ec-recipient-email">{r.email}</span>
                              {r.error ? <span className="ec-history-err"> — {r.error}</span> : null}
                            </li>
                          ))}
                          {s.failedRecipients.length < s.failed && (
                            <li className="ui-hint">
                              …and {s.failed - s.failedRecipients.length} more not stored individually
                            </li>
                          )}
                        </ul>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setRetryResult(null);
                            setRetryError(null);
                            setRetryTarget(s);
                          }}
                          disabled={s.failedRecipients.length === 0}
                        >
                          Retry {s.failedRecipients.length} failed
                        </Button>
                        {s.failedRecipients.length === 0 && (
                          <Hint>No stored recipient rows to retry for this send.</Hint>
                        )}
                      </>
                    ) : (
                      <Hint>Every recipient was delivered.</Hint>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {retryTarget && (
        <div className="ec-modal-backdrop">
          <div className="ec-modal">
            {retryResult ? (
              <>
                <h2>Retry complete</h2>
                <p>
                  {retryResult.sent} of {retryResult.attempted} delivered
                  {retryResult.failed > 0 ? `, ${retryResult.failed} still failed` : ""}.
                </p>
                {retryResult.failed > 0 && (
                  <Hint>
                    The remaining failures were logged as a new history entry — you can retry those again once Gmail
                    settles.
                  </Hint>
                )}
                <div className="ec-modal-actions">
                  <Button variant="primary" onClick={closeRetry}>
                    Done
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h2>Retry {retryTarget.failedRecipients.length} failed recipients?</h2>
                <p>
                  Re-sends &ldquo;<strong>{retryTarget.subject || "(no subject)"}</strong>&rdquo; — same content — to only
                  the {retryTarget.failedRecipients.length} recipient
                  {retryTarget.failedRecipients.length === 1 ? "" : "s"} this send failed on.
                </p>
                {retryError && <Alert>{retryError}</Alert>}
                <div className="ec-modal-actions">
                  <Button onClick={closeRetry} disabled={retrying}>
                    Cancel
                  </Button>
                  <Button variant="primary" onClick={runRetry} loading={retrying}>
                    {retrying ? "Retrying…" : "Retry now"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
