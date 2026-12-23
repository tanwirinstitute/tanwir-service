"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { errorMessage, type Thrown } from "@tanwir/shared/errors";
import { scheduledEmailSchema, type ScheduledEmail } from "@tanwir/shared/types/scheduledEmail";
import { apiRequest } from "@/lib/tanwirApiClient";

const listResponseSchema = z.object({ scheduled: z.array(scheduledEmailSchema) });
const emptyResponseSchema = z.object({});
const SENDING_POLL_MS = 20_000;

function formatSendAt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusText(email: ScheduledEmail): string {
  if (email.status === "sending") {
    const done = email.sent + email.failed;
    return email.totalRecipients ? `Sending… ${done} of ${email.totalRecipients}` : "Sending…";
  }
  if (email.status === "failed") return "Not sent";
  if (new Date(email.sendAt).getTime() <= Date.now()) return "Starting within a minute";
  return `Sends ${formatSendAt(email.sendAt)}`;
}

export default function ScheduledEmails({ refreshKey }: { refreshKey: number }) {
  const [scheduled, setScheduled] = useState<ScheduledEmail[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest("/api/email/scheduled", listResponseSchema)
      .then((data) => {
        if (cancelled) return;
        setScheduled(data.scheduled);
        setError(null);
      })
      .catch((err: Thrown) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, reloadTick]);

  const anySending = scheduled?.some((email) => email.status === "sending") ?? false;
  useEffect(() => {
    if (!anySending) return;
    const timer = setInterval(() => setReloadTick((tick) => tick + 1), SENDING_POLL_MS);
    return () => clearInterval(timer);
  }, [anySending]);

  const cancel = useCallback(
    async (email: ScheduledEmail) => {
      setCancelling(email.id);
      setError(null);
      try {
        await apiRequest(`/api/email/scheduled/${encodeURIComponent(email.id)}`, emptyResponseSchema, { method: "DELETE" });
        load();
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setCancelling(null);
      }
    },
    [load]
  );

  if (!loading && !error && scheduled && scheduled.length === 0) return null;

  return (
    <div className="ec-panel ec-history">
      <div className="ec-history-head">
        <p className="ec-label">Scheduled</p>
        <button type="button" className="ec-btn ec-btn-sm" onClick={load} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {loading && !scheduled && <p className="ec-hint">Loading scheduled emails…</p>}
      {error && <p className="ec-error">{error}</p>}

      {scheduled && scheduled.length > 0 && (
        <ul className="ec-history-list">
          {scheduled.map((email) => (
            <li key={email.id} className="ec-history-item">
              <div className="ec-history-row">
                <span className="ec-history-main">
                  <span className="ec-history-subject">{email.subject || "(no subject)"}</span>
                  <span className="ec-history-meta">
                    {statusText(email)} · {email.audienceLabel}
                    {email.createdBy.email ? ` · ${email.createdBy.email}` : ""}
                  </span>
                  {email.lastError && <span className="ec-history-err">{email.lastError}</span>}
                </span>
                {email.status !== "sending" && (
                  <button
                    type="button"
                    className="ec-btn ec-btn-sm"
                    onClick={() => void cancel(email)}
                    disabled={cancelling === email.id}
                  >
                    {cancelling === email.id ? "Cancelling…" : email.status === "failed" ? "Dismiss" : "Cancel"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="ec-hint">
        Recipients are picked when the email goes out, so late registrations are included. Finished sends move to Recent sends below.
      </p>
    </div>
  );
}
