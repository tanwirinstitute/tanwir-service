"use client";

import { useCallback, useState } from "react";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";
import { scheduledEmailSchema, type ScheduledEmail } from "@tanwir/shared/types/scheduledEmail";
import { apiRequest } from "@/lib/tanwirApiClient";
import { createListStore, useListStore } from "@/lib/listStore";
import {
  Alert,
  Button,
  Hint,
  Label,
  Loading,
} from "@/components/ui";

const listResponseSchema = z.object({ scheduled: z.array(scheduledEmailSchema) });
const emptyResponseSchema = z.object({});
const SENDING_POLL_MS = 20_000;

const scheduledStore = createListStore(
  async () => (await apiRequest("/api/email/scheduled", listResponseSchema)).scheduled,
  {
    pollWhile: (scheduled) => scheduled.some((email) => email.status === "sending"),
    pollMs: SENDING_POLL_MS,
  }
);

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
  const { data: scheduled, loading, error: loadError } = useListStore(scheduledStore, refreshKey);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const error = cancelError ?? loadError;

  const load = useCallback(() => {
    setCancelError(null);
    void scheduledStore.reload();
  }, []);

  const cancel = useCallback(
    async (email: ScheduledEmail) => {
      setCancelling(email.id);
      setCancelError(null);
      try {
        await apiRequest(`/api/email/scheduled/${encodeURIComponent(email.id)}`, emptyResponseSchema, { method: "DELETE" });
        load();
      } catch (err) {
        setCancelError(errorMessage(err));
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
                    {statusText(email)} · {email.audienceLabel}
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
