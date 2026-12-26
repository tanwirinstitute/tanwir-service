"use client";

import { Alert, Button, Hint, Label, Loading } from "@/components/ui";
import { scheduledStatusText } from "../_lib/scheduled";
import { useScheduledEmails } from "../_lib/useScheduledEmails";

export default function ScheduledEmails() {
  const { scheduled, loading, error, cancellingId: cancelling, refresh: load, cancel } = useScheduledEmails();

  if (!loading && !error && scheduled && scheduled.length === 0) return null;

  return (
    <div className="ec-panel ec-history">
      <div className="ec-history-head">
        <Label>Scheduled</Label>
        <Button size="sm" onClick={load} loading={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {loading && !scheduled && <Loading>Loading scheduled emails…</Loading>}
      {error && <Alert>{error}</Alert>}

      {scheduled && scheduled.length > 0 && (
        <ul className="ec-history-list">
          {scheduled.map((email) => (
            <li key={email.id} className="ec-history-item">
              <div className="ec-history-row">
                <span className="ec-history-main">
                  <span className="ec-history-subject">{email.subject || "(no subject)"}</span>
                  <span className="ec-history-meta">
                    {scheduledStatusText(email)} · {email.audienceLabel}
                    {email.createdBy.email ? ` · ${email.createdBy.email}` : ""}
                  </span>
                  {email.lastError && <span className="ec-history-err">{email.lastError}</span>}
                </span>
                {email.status !== "sending" && (
                  <Button
                    size="sm"
                    variant={email.status === "failed" ? "secondary" : "danger"}
                    onClick={() => void cancel(email)}
                    loading={cancelling === email.id}
                  >
                    {cancelling === email.id ? "Cancelling…" : email.status === "failed" ? "Dismiss" : "Cancel"}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Hint>
        Recipients are picked when the email goes out, so late registrations are included. Finished sends move to Recent sends below.
      </Hint>
    </div>
  );
}
