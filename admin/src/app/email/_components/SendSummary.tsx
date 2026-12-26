import { Button, Hint } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { BlastProgress } from "../_lib/runBlast";

export function ScheduledSummary({
  subject,
  audienceLabel,
  at,
  onViewScheduled,
  onStartOver,
}: {
  subject: string;
  audienceLabel: string;
  at: string;
  onViewScheduled: () => void;
  onStartOver: () => void;
}) {
  return (
    <div className="ec-panel ec-summary">
      <h2>Email scheduled</h2>
      <p>
        &ldquo;{subject}&rdquo; will go to <strong>{audienceLabel}</strong> on{" "}
        <strong>{formatDateTime(at, { weekday: "long", month: "long" })}</strong>.
      </p>
      <Hint>
        It sends on its own, so you can close this tab. Recipients are picked at send time. You can cancel it from the History tab
        until it starts.
      </Hint>
      <div className="ec-modal-actions">
        <Button onClick={onViewScheduled}>View scheduled emails</Button>
        <Button variant="primary" onClick={onStartOver}>
          Compose another email
        </Button>
      </div>
    </div>
  );
}

function historyNote(historySaved: boolean, failed: number): string {
  if (!historySaved) return "Heads up: this send couldn't be saved to History, so its failures can't be retried later.";
  return failed > 0 ? "Saved to History — you can retry the failed recipients from there." : "Saved to History.";
}

export function DoneSummary({
  progress,
  historySaved,
  onStartOver,
}: {
  progress: BlastProgress;
  historySaved: boolean;
  onStartOver: () => void;
}) {
  return (
    <div className="ec-panel ec-summary">
      <h2>Send complete</h2>
      <p>
        {progress.sent} of {progress.total} sent successfully
        {progress.failed > 0 ? `, ${progress.failed} failed` : ""}.
      </p>
      {progress.failures.length > 0 && (
        <div className="ec-failures">
          <p className="ec-failures-title">Failed:</p>
          <ul>
            {progress.failures.map((f) => (
              <li key={f.email}>
                {f.email}
                {f.error ? ` — ${f.error}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Hint>{historyNote(historySaved, progress.failed)}</Hint>
      <Button variant="primary" onClick={onStartOver}>
        Compose another email
      </Button>
    </div>
  );
}
