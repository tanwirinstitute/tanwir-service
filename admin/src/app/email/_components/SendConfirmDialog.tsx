import { Alert, Button, Field, SegmentedControl, Stack, TextInput, type Segment } from "@/components/ui";
import { toDateTimeInputValue } from "@/lib/format";
import type { DeliveryDraft, DeliveryMode } from "../_lib/sendFlow";

const DELIVERY_OPTIONS: readonly Segment<DeliveryMode>[] = [
  { value: "now", label: "Send now" },
  { value: "later", label: "Schedule" },
];

interface Props {
  recipientCount: number;
  audienceLabel: string;
  draft: DeliveryDraft;
  scheduling: boolean;
  scheduleError: string | null;
  onModeChange: (mode: DeliveryMode) => void;
  onScheduleAtChange: (value: string) => void;
  onCancel: () => void;
  onSendNow: () => void;
  onSchedule: () => void;
}

export default function SendConfirmDialog({
  recipientCount,
  audienceLabel,
  draft,
  scheduling,
  scheduleError,
  onModeChange,
  onScheduleAtChange,
  onCancel,
  onSendNow,
  onSchedule,
}: Props) {
  return (
    <div className="ec-modal-backdrop">
      <div className="ec-modal">
        <h2>Send to {recipientCount} students?</h2>
        <p>
          Audience: <strong>{audienceLabel}</strong>. This sends a real email to every recipient and can&apos;t be undone.
        </p>
        <Stack gap="lg">
          <div>
            <SegmentedControl label="Delivery" value={draft.mode} options={DELIVERY_OPTIONS} onChange={onModeChange} />
          </div>
          {draft.mode === "later" && (
            <Field
              label="Send on"
              htmlFor="ec-schedule-at"
              hint={`Your local time (${Intl.DateTimeFormat().resolvedOptions().timeZone}). The recipient count may change if more students register before then.`}
            >
              <TextInput
                id="ec-schedule-at"
                type="datetime-local"
                value={draft.scheduleAt}
                min={toDateTimeInputValue(new Date())}
                onValueChange={onScheduleAtChange}
              />
            </Field>
          )}
        </Stack>
        {scheduleError && <Alert>{scheduleError}</Alert>}
        <div className="ec-modal-actions">
          <Button onClick={onCancel} disabled={scheduling}>
            Cancel
          </Button>
          {draft.mode === "now" ? (
            <Button variant="primary" onClick={onSendNow}>
              Send now
            </Button>
          ) : (
            <Button variant="primary" onClick={onSchedule} loading={scheduling}>
              {scheduling ? "Scheduling…" : "Schedule email"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
