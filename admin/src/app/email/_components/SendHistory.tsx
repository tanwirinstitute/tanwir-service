"use client";

import { formatDateTime } from "@/lib/format";
import { Alert, Button, EmptyState, ErrorState, Hint, Label, Loading } from "@/components/ui";
import { useSendHistory } from "../_lib/useSendHistory";

export default function SendHistory() {
  const { sends, loading, error, refresh: load, expanded, toggle, retry, openRetry, closeRetry, runRetry } = useSendHistory();
  const retryTarget = retry?.target ?? null;
  const retryResult = retry?.phase === "done" ? retry.result : null;
  const retrying = retry?.phase === "retrying";
  const retryError = retry?.phase === "confirm" ? retry.error : null;

  return (
    <div className="ec-panel ec-history">
      <div className="ec-history-head">
        <Label>Recent sends</Label>
        <Button size="sm" onClick={() => void load()} loading={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {loading && !sends && <Loading>Loading history…</Loading>}
      {error && (
        <ErrorState
          title="Couldn't load send history"
          action={
            <Button block onClick={() => void load()} loading={loading}>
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
                  onClick={() => toggle(s.id)}
                  aria-expanded={isOpen}
                >
                  <span className="ec-history-main">
                    <span className="ec-history-subject">{s.subject || "(no subject)"}</span>
                    <span className="ec-history-meta">
                      {formatDateTime(s.createdAt, { year: true })} · {s.audienceLabel}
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
                          onClick={() => openRetry(s)}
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
                  <Button variant="primary" onClick={() => void runRetry()} loading={retrying}>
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
