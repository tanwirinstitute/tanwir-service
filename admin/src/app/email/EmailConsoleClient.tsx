"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import SignOutButton from "../SignOutButton";
import RichTextEditor from "./RichTextEditor";
import SendHistory from "./SendHistory";
import ScheduledEmails from "./ScheduledEmails";
import {
  Alert,
  Button,
  Field,
  Hint,
  Label,
  SegmentedControl,
  Select,
  Stack,
  TextInput,
  type Segment,
} from "@/components/ui";
import { z } from "zod";
import {
  blastBatchResultSchema,
  recipientSchema,
  type BlastRecipientResult,
  type CourseCatalogEntry,
  type EventCatalogEntry,
  type HistoryRecipient,
  type Recipient,
  type SectionCatalogEntry,
} from "@tanwir/shared/types/email";
import { errorMessage } from "@tanwir/shared/errors";
import { scheduledEmailSchema } from "@tanwir/shared/types/scheduledEmail";
import { apiRequest } from "@/lib/tanwirApiClient";
import { GMAIL_RATE_WINDOW_MS, GMAIL_SENDS_PER_MINUTE, isRateLimitedResult } from "@tanwir/shared/emailRateLimit";

const recipientsResponseSchema = z.object({ recipients: z.array(recipientSchema) });
const emptyResponseSchema = z.object({});

type ConsoleView = "compose" | "history";

type AudienceType = "all" | "course" | "event";
type SendPhase = "idle" | "confirming" | "sending" | "done" | "scheduled";
type DeliveryMode = "now" | "later";
type TestStatus = "idle" | "sending" | "sent" | "error";

interface Progress {
  total: number;
  sent: number;
  failed: number;
  failures: BlastRecipientResult[];
  resumeAt: number | null;
}

interface QueuedRecipient {
  recipient: Recipient;
  attempts: number;
}

interface Audience {
  type: AudienceType;
  productNames?: string[];
  academicYear?: string;
  semester?: string;
  productId?: string;
}

const AUDIENCE_OPTIONS: readonly Segment<AudienceType>[] = [
  { value: "all", label: "All students" },
  { value: "course", label: "Course / term" },
  { value: "event", label: "Event" },
];

const DELIVERY_OPTIONS: readonly Segment<DeliveryMode>[] = [
  { value: "now", label: "Send now" },
  { value: "later", label: "Schedule" },
];

/** Vertical spacing between stacked Fields (the kit's Field carries no outer margin). */

const BATCH_SIZE = 25;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toLocalInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function nextFullHour(): string {
  const date = new Date();
  date.setHours(date.getHours() + 1, 0, 0, 0);
  return toLocalInputValue(date);
}

function formatScheduledTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const scheduleResponseSchema = z.object({ scheduled: scheduledEmailSchema });
const MAX_ATTEMPTS = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForCapacity(sendLog: number[], count: number, now: number): number {
  const recent = sendLog.filter((t) => t > now - GMAIL_RATE_WINDOW_MS).sort((a, b) => a - b);
  const excess = recent.length + count - GMAIL_SENDS_PER_MINUTE;
  if (excess <= 0) return 0;
  return recent[excess - 1] + GMAIL_RATE_WINDOW_MS - now;
}
const PREVIEW_DEBOUNCE_MS = 350;

function groupByAcademicYear<T extends { academicYear: string }>(items: T[]): { academicYear: string; items: T[] }[] {
  const byYear = new Map<string, T[]>();
  for (const item of items) {
    const group = byYear.get(item.academicYear);
    if (group) group.push(item);
    else byYear.set(item.academicYear, [item]);
  }
  return Array.from(byYear, ([academicYear, groupItems]) => ({ academicYear, items: groupItems })).sort((a, b) =>
    b.academicYear.localeCompare(a.academicYear)
  );
}

function courseOptionLabel(course: CourseCatalogEntry): string {
  return course.key.startsWith("program:") ? `All ${course.displayName}` : course.displayName;
}

interface Props {
  adminEmail: string | null;
  courses: CourseCatalogEntry[];
  sections: SectionCatalogEntry[];
  events: EventCatalogEntry[];
}

export default function EmailConsoleClient({ adminEmail, courses, sections, events }: Props) {
  const [view, setView] = useState<ConsoleView>("compose");
  const [historyKey, setHistoryKey] = useState(0);

  const [audienceType, setAudienceType] = useState<AudienceType>("all");
  const [courseId, setCourseId] = useState("");
  const [sectionKey, setSectionKey] = useState("");
  const [eventId, setEventId] = useState("");

  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");

  const [testStatus, setTestStatus] = useState<TestStatus>("idle");
  const [testError, setTestError] = useState<string | null>(null);

  const [sendPhase, setSendPhase] = useState<SendPhase>("idle");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("now");
  const [scheduleAt, setScheduleAt] = useState(nextFullHour);
  const [scheduling, setScheduling] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [historySaved, setHistorySaved] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [previewRecipients, setPreviewRecipients] = useState<Recipient[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const hasAudienceSelection =
    audienceType === "all" || (audienceType === "event" ? Boolean(eventId) : Boolean(courseId) || Boolean(sectionKey));

  const courseGroups = useMemo(() => groupByAcademicYear(courses), [courses]);
  const selectedCourse = useMemo(() => courses.find((c) => c.key === courseId), [courses, courseId]);
  const sectionGroups = useMemo(
    () =>
      groupByAcademicYear(
        selectedCourse
          ? selectedCourse.semesters.map((semester) => ({ academicYear: selectedCourse.academicYear, semester }))
          : sections
      ),
    [sections, selectedCourse]
  );

  const buildAudience = useCallback((): Audience => {
    if (audienceType === "all") return { type: "all" };
    if (audienceType === "event") return { type: "event", productId: eventId };
    const [sectionYear, semester] = sectionKey ? sectionKey.split("__") : [undefined, undefined];
    const course = courses.find((c) => c.key === courseId);
    if (course) return { type: "course", productNames: course.productNames, academicYear: course.academicYear, semester };
    return { type: "course", academicYear: sectionYear, semester };
  }, [audienceType, courseId, courses, sectionKey, eventId]);

  const audienceLabel = useMemo(() => {
    if (audienceType === "all") return "All students";
    if (audienceType === "event") {
      const event = events.find((e) => e.productId === eventId);
      return event ? `${event.productName} registrants` : "(choose an event)";
    }
    const course = courses.find((c) => c.key === courseId);
    const [academicYear, semester] = sectionKey ? sectionKey.split("__") : [undefined, undefined];
    if (course) return `${courseOptionLabel(course)} — ${semester ? `${semester} ` : ""}${course.academicYear}`;
    return academicYear && semester ? `${semester} ${academicYear}` : "(choose a course or term)";
  }, [audienceType, courseId, courses, sectionKey, eventId, events]);

  const canCompose = subject.trim().length > 0 && bodyHtml.trim().length > 0;

  useEffect(() => {
    if (!hasAudienceSelection) {
      setPreviewRecipients(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);

    const timeout = setTimeout(async () => {
      try {
        const data = await apiRequest("/api/email/recipients", recipientsResponseSchema, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audience: buildAudience() }),
        });
        if (!cancelled) setPreviewRecipients(data.recipients);
      } catch (err) {
        if (!cancelled) {
          setPreviewError(errorMessage(err));
          setPreviewRecipients(null);
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, PREVIEW_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [hasAudienceSelection, buildAudience]);

  const sendTest = useCallback(async () => {
    setTestStatus("sending");
    setTestError(null);
    try {
      await apiRequest("/api/email/send-test", emptyResponseSchema, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, bodyHtml }),
      });
      setTestStatus("sent");
    } catch (err) {
      setTestStatus("error");
      setTestError(errorMessage(err));
    }
  }, [subject, bodyHtml]);

  const startBlast = useCallback(() => {
    setError(null);
    if (!previewRecipients || previewRecipients.length === 0) {
      setError("No recipients match this audience — nothing to send.");
      return;
    }
    setSendPhase("confirming");
  }, [previewRecipients]);

  const recordHistory = useCallback(
    async (recipients: Recipient[], failures: BlastRecipientResult[], label: string) => {
      const errorByEmail = new Map(failures.map((f) => [f.email, f.error]));
      const failedEmails = new Set(failures.map((f) => f.email));
      const payload: HistoryRecipient[] = recipients.map((r) =>
        failedEmails.has(r.email)
          ? { email: r.email, name: r.name, status: "failed", error: errorByEmail.get(r.email) || "send failed" }
          : { email: r.email, name: r.name, status: "sent" }
      );
      try {
        await apiRequest("/api/email/history", emptyResponseSchema, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subject, bodyHtml, audienceLabel: label, recipients: payload }),
        });
        setHistoryKey((k) => k + 1);
        return true;
      } catch (err) {
        console.error("Failed to record send to history:", err);
        return false;
      }
    },
    [subject, bodyHtml]
  );

  const confirmBlast = useCallback(async () => {
    const recipients = previewRecipients ?? [];
    const label = audienceLabel;
    setSendPhase("sending");
    const runningProgress: Progress = { total: recipients.length, sent: 0, failed: 0, failures: [], resumeAt: null };
    setProgress({ ...runningProgress });

    const queue: QueuedRecipient[] = recipients.map((recipient) => ({ recipient, attempts: 0 }));
    const sendLog: number[] = [];
    let cooldownUntil = 0;

    const pause = async (until: number) => {
      runningProgress.resumeAt = until;
      setProgress({ ...runningProgress });
      await sleep(until - Date.now());
      runningProgress.resumeAt = null;
      setProgress({ ...runningProgress });
    };

    while (queue.length > 0) {
      const batch = queue.splice(0, BATCH_SIZE);
      const now = Date.now();
      const resumeAt = Math.max(cooldownUntil, now + waitForCapacity(sendLog, batch.length, now));
      if (resumeAt > now) await pause(resumeAt);

      const byEmail = new Map(batch.map((item) => [item.recipient.email, item]));
      try {
        const data = await apiRequest("/api/email/send-blast", blastBatchResultSchema, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subject, bodyHtml, recipients: batch.map((item) => item.recipient) }),
        });
        const finishedAt = Date.now();
        sendLog.push(...batch.map(() => finishedAt));
        const retry: QueuedRecipient[] = [];
        for (const result of data.results) {
          const item = byEmail.get(result.email);
          if (result.success) {
            runningProgress.sent += 1;
          } else if (item && isRateLimitedResult(result) && item.attempts + 1 < MAX_ATTEMPTS) {
            retry.push({ recipient: item.recipient, attempts: item.attempts + 1 });
          } else {
            runningProgress.failed += 1;
            runningProgress.failures.push(result);
          }
        }
        if (retry.length > 0) {
          cooldownUntil = finishedAt + GMAIL_RATE_WINDOW_MS;
          queue.unshift(...retry);
        }
      } catch (err) {
        sendLog.push(...batch.map(() => Date.now()));
        runningProgress.failed += batch.length;
        runningProgress.failures.push(
          ...batch.map((item) => ({ email: item.recipient.email, success: false, error: errorMessage(err) }))
        );
      }
      setProgress({ ...runningProgress });
    }

    const recorded = await recordHistory(recipients, runningProgress.failures, label);
    setHistorySaved(recorded);
    setSendPhase("done");
  }, [previewRecipients, audienceLabel, subject, bodyHtml, recordHistory]);

  useEffect(() => {
    if (sendPhase !== "sending") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sendPhase]);

  const scheduleBlast = useCallback(async () => {
    const sendAt = new Date(scheduleAt);
    if (Number.isNaN(sendAt.getTime())) {
      setScheduleError("Pick a date and time");
      return;
    }
    if (sendAt.getTime() < Date.now()) {
      setScheduleError("Pick a time in the future");
      return;
    }
    setScheduling(true);
    setScheduleError(null);
    try {
      const data = await apiRequest("/api/email/scheduled", scheduleResponseSchema, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          bodyHtml,
          audienceLabel,
          audience: buildAudience(),
          sendAt: sendAt.toISOString(),
        }),
      });
      setScheduledFor(data.scheduled.sendAt);
      setHistoryKey((k) => k + 1);
      setSendPhase("scheduled");
    } catch (err) {
      setScheduleError(errorMessage(err));
    } finally {
      setScheduling(false);
    }
  }, [scheduleAt, subject, bodyHtml, audienceLabel, buildAudience]);

  const startOver = useCallback(() => {
    setSendPhase("idle");
    setDeliveryMode("now");
    setScheduleAt(nextFullHour());
    setScheduleError(null);
    setScheduledFor(null);
    setProgress(null);
    setHistorySaved(true);
    setSubject("");
    setBodyHtml("");
    setTestStatus("idle");
    setTestError(null);
  }, []);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link href="/" className="brand brand-link">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo" priority />
          <div>
            <h1>Email Console</h1>
            <p className="dashboard-subtitle">Compose and send email to students</p>
          </div>
        </Link>
        <SignOutButton />
      </header>

      <div className="ec-viewtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={view === "compose"}
          className={view === "compose" ? "ec-viewtab active" : "ec-viewtab"}
          onClick={() => setView("compose")}
        >
          Compose
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "history"}
          className={view === "history" ? "ec-viewtab active" : "ec-viewtab"}
          onClick={() => setView("history")}
          disabled={sendPhase === "sending"}
        >
          History
        </button>
      </div>

      {view === "history" ? (
        <>
          <ScheduledEmails refreshKey={historyKey} />
          <SendHistory refreshKey={historyKey} />
        </>
      ) : sendPhase === "scheduled" && scheduledFor ? (
        <div className="ec-panel ec-summary">
          <h2>Email scheduled</h2>
          <p>
            &ldquo;{subject}&rdquo; will go to <strong>{audienceLabel}</strong> on <strong>{formatScheduledTime(scheduledFor)}</strong>.
          </p>
          <Hint>
            It sends on its own, so you can close this tab. Recipients are picked at send time. You can cancel it from the History tab
            until it starts.
          </Hint>
          <div className="ec-modal-actions">
            <Button onClick={() => setView("history")}>View scheduled emails</Button>
            <Button variant="primary" onClick={startOver}>
              Compose another email
            </Button>
          </div>
        </div>
      ) : sendPhase === "done" && progress ? (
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
          <Hint>
            {historySaved
              ? progress.failed > 0
                ? "Saved to History — you can retry the failed recipients from there."
                : "Saved to History."
              : "Heads up: this send couldn't be saved to History, so its failures can't be retried later."}
          </Hint>
          <Button variant="primary" onClick={startOver}>
            Compose another email
          </Button>
        </div>
      ) : (
        <div className="ec-layout">
          <Stack gap="lg" className="ec-panel">
            <Stack gap="lg">
              <Field label="Audience">
                <SegmentedControl label="Audience" value={audienceType} options={AUDIENCE_OPTIONS} onChange={setAudienceType} />
              </Field>

              {audienceType === "event" && (
                <Field label="Event" htmlFor="ec-event" hint="Emails everyone who registered, once per email address.">
                  <Select
                    id="ec-event"
                    value={eventId}
                    onValueChange={setEventId}
                    options={[
                      { value: "", label: "Choose an event…" },
                      ...events.map((ev) => ({
                        value: ev.productId,
                        label: `${ev.productName} (${ev.registrations} registrations)`,
                      })),
                    ]}
                  />
                </Field>
              )}

              {audienceType === "course" && (
                <>
                  <Select
                    label="Course"
                    id="ec-course"
                    value={courseId}
                    onValueChange={(value) => {
                      const next = courses.find((c) => c.key === value);
                      setCourseId(value);
                      setSectionKey((current) => {
                        if (!next || !current) return current;
                        const [year, semester] = current.split("__");
                        return year === next.academicYear && next.semesters.includes(semester) ? current : "";
                      });
                    }}
                  >
                    <option value="">All courses</option>
                    {courseGroups.map((group) => (
                      <optgroup key={group.academicYear} label={group.academicYear}>
                        {group.items.map((c) => (
                          <option key={c.key} value={c.key}>
                            {courseOptionLabel(c)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>

                  <Field
                    label="Term"
                    htmlFor="ec-section"
                    hint="Pick a course, a term, or both (for example Foundations Year 1, Fall). Full-year registrations count in both Fall and Spring."
                  >
                    <Select id="ec-section" value={sectionKey} onValueChange={setSectionKey}>
                      <option value="">{selectedCourse ? "All terms of this course" : "All terms"}</option>
                      {sectionGroups.map((group) => (
                        <optgroup key={group.academicYear} label={group.academicYear}>
                          {group.items.map((s) => (
                            <option key={`${s.academicYear}__${s.semester}`} value={`${s.academicYear}__${s.semester}`}>
                              {s.semester}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </Select>
                  </Field>
                </>
              )}

              <Field label="Subject" htmlFor="ec-subject">
                <TextInput id="ec-subject" value={subject} onValueChange={setSubject} placeholder="Subject line" />
              </Field>

              <Field
                label="Message"
                hint="Use the name tag to insert each recipient's first/last name where you want a personalized greeting."
              >
                <RichTextEditor onChange={setBodyHtml} />
              </Field>
            </Stack>

            {error && <Alert>{error}</Alert>}

            <div className="ec-actions">
              <div className="ec-test-action">
                <Button disabled={!canCompose} loading={testStatus === "sending"} onClick={sendTest}>
                  {testStatus === "sending" ? "Sending test…" : "Send test to myself"}
                </Button>
                {testStatus === "sent" && <span className="ec-test-status ec-test-ok">Sent to {adminEmail}</span>}
                {testStatus === "error" && <span className="ec-test-status ec-test-fail">{testError}</span>}
              </div>

              <Button
                variant="primary"
                disabled={!canCompose || !hasAudienceSelection || !previewRecipients || previewRecipients.length === 0}
                loading={previewLoading}
                onClick={startBlast}
              >
                {previewLoading ? "Resolving recipients…" : `Send to ${audienceLabel}`}
              </Button>
            </div>
          </Stack>

          <div className="ec-side">
            <div className="ec-panel ec-recipients">
              <Label>Recipients</Label>
              {!hasAudienceSelection && <Hint>Choose an audience to see who this would reach.</Hint>}
              {hasAudienceSelection && previewLoading && <Hint>Resolving recipients…</Hint>}
              {hasAudienceSelection && previewError && <Alert>{previewError}</Alert>}
              {hasAudienceSelection && !previewLoading && !previewError && previewRecipients && (
                <>
                  <p className="ec-recipients-count">
                    {previewRecipients.length} recipient{previewRecipients.length === 1 ? "" : "s"}
                  </p>
                  {previewRecipients.length > 0 && (
                    <ul className="ec-recipients-list">
                      {previewRecipients
                        .slice()
                        .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email))
                        .map((r) => (
                          <li key={r.email}>
                            {r.name ? <span className="ec-recipient-name">{r.name}</span> : null}
                            <span className="ec-recipient-email">{r.email}</span>
                          </li>
                        ))}
                    </ul>
                  )}
                </>
              )}
            </div>

            <div className="ec-panel ec-preview">
              <Label>Preview</Label>
              <div className="ec-preview-card">
                <p className="ec-preview-subject">{subject || "(no subject)"}</p>
                <div className="ec-preview-logo">
                  <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} />
                </div>
                <div className="ec-preview-body" dangerouslySetInnerHTML={{ __html: bodyHtml || "<p><em>Start writing to see a preview…</em></p>" }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {view === "compose" && sendPhase === "confirming" && (
        <div className="ec-modal-backdrop">
          <div className="ec-modal">
            <h2>Send to {previewRecipients?.length ?? 0} students?</h2>
            <p>
              Audience: <strong>{audienceLabel}</strong>. This sends a real email to every recipient and can&apos;t be undone.
            </p>
            <Stack gap="lg">
              <div>
                <SegmentedControl label="Delivery" value={deliveryMode} options={DELIVERY_OPTIONS} onChange={setDeliveryMode} />
              </div>
              {deliveryMode === "later" && (
                <Field
                  label="Send on"
                  htmlFor="ec-schedule-at"
                  hint={`Your local time (${Intl.DateTimeFormat().resolvedOptions().timeZone}). The recipient count may change if more students register before then.`}
                >
                  <TextInput
                    id="ec-schedule-at"
                    type="datetime-local"
                    value={scheduleAt}
                    min={toLocalInputValue(new Date())}
                    onValueChange={setScheduleAt}
                  />
                </Field>
              )}
            </Stack>
            {scheduleError && <Alert>{scheduleError}</Alert>}
            <div className="ec-modal-actions">
              <Button
                onClick={() => {
                  setSendPhase("idle");
                  setScheduleError(null);
                }}
                disabled={scheduling}
              >
                Cancel
              </Button>
              {deliveryMode === "now" ? (
                <Button variant="primary" onClick={confirmBlast}>
                  Send now
                </Button>
              ) : (
                <Button variant="primary" onClick={() => void scheduleBlast()} loading={scheduling}>
                  {scheduling ? "Scheduling…" : "Schedule email"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {view === "compose" && sendPhase === "sending" && progress && (
        <div className="ec-modal-backdrop">
          <div className="ec-modal">
            <h2>Sending…</h2>
            <div className="ec-progress-bar">
              <div className="ec-progress-fill" style={{ width: `${((progress.sent + progress.failed) / progress.total) * 100}%` }} />
            </div>
            <p>
              {progress.sent + progress.failed} of {progress.total} processed ({progress.sent} sent
              {progress.failed > 0 ? `, ${progress.failed} failed` : ""})
            </p>
            {progress.resumeAt !== null && <ResumeCountdown resumeAt={progress.resumeAt} />}
            <Hint>Gmail allows about {GMAIL_SENDS_PER_MINUTE} emails a minute, so large sends pause between batches. Keep this tab open.</Hint>
          </div>
        </div>
      )}
    </main>
  );
}

function ResumeCountdown({ resumeAt }: { resumeAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((resumeAt - now) / 1000));
  return <Hint>Pausing for Gmail&apos;s sending limit. Resuming in {seconds}s…</Hint>;
}
