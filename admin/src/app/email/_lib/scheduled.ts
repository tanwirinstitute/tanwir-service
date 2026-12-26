import { formatDateTime } from "@/lib/format";
import type { ScheduledEmail } from "@tanwir/shared/types/scheduledEmail";

export function scheduledStatusText(email: ScheduledEmail, now: number = Date.now()): string {
  if (email.status === "sending") {
    const done = email.sent + email.failed;
    return email.totalRecipients ? `Sending… ${done} of ${email.totalRecipients}` : "Sending…";
  }
  if (email.status === "failed") return "Not sent";
  if (new Date(email.sendAt).getTime() <= now) return "Starting within a minute";
  return `Sends ${formatDateTime(email.sendAt, { weekday: "short" })}`;
}
