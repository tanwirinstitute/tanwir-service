"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Timestamp } from "firebase/firestore";
import { AdminDataError, updateScholarship, wire } from "@/lib/adminDataClient";
import { isOneOf } from "@tanwir/shared/guards";
import type { FirestoreTimestamp } from "@tanwir/shared/firestore";
import {
  isOnOrAfterCutoff,
  normalizeConsented,
  normalizeStatus,
  normalizeZakat,
  CONSENTED_CANONICAL_VALUE,
  SCHOLARSHIP_CUTOFF_ISO,
} from "@/lib/scholarshipMatching";
import {
  SCHOLARSHIP_TEXT_KEYS,
  type ScholarshipPatch,
  type ScholarshipRecord,
  type ScholarshipTextKey,
} from "@tanwir/shared/types/scholarship";

type ScholarshipWithId = ScholarshipRecord & { id: string };

const TEXT_KEYS = SCHOLARSHIP_TEXT_KEYS;
type TextKey = ScholarshipTextKey;

const STATUS_VALUES = ["", "approved", "denied"] as const;
const ZAKAT_VALUES = ["", "Yes", "No"] as const;
const CONSENT_VALUES = ["recorded", "not-recorded"] as const;

interface FormState {
  text: Record<TextKey, string>;
  status: (typeof STATUS_VALUES)[number];
  zakat: (typeof ZAKAT_VALUES)[number];
  consent: (typeof CONSENT_VALUES)[number];
  reviewDate: string;
}

function dateInputValue(value: FirestoreTimestamp | null | undefined): string {
  if (!value) return "";
  const date = value.toDate();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function dateInputToTimestamp(value: string): Timestamp | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return Timestamp.fromDate(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function formatDate(value: FirestoreTimestamp | string | null | undefined): string | null {
  if (!value || typeof value !== "object") return null;
  return value.toDate().toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function textOf(value: string | number | null | undefined): string {
  return value == null ? "" : String(value);
}

function initialForm(record: ScholarshipWithId): FormState {
  const text: Record<TextKey, string> = {
    firstName: textOf(record.firstName),
    lastName: textOf(record.lastName),
    email: textOf(record.email),
    phone: textOf(record.phone),
    age: textOf(record.age),
    gender: textOf(record.gender),
    employment: textOf(record.employment),
    details: textOf(record.details),
    course: textOf(record.course),
    need: textOf(record.need),
    reviewedBy: textOf(record.reviewedBy),
    reason: textOf(record.reason),
    interest: textOf(record.interest),
    comments: textOf(record.comments),
  };

  const status = normalizeStatus(record.status);
  const zakat = normalizeZakat(record.zakat);

  return {
    text,
    status: status === "unknown" ? "" : status,
    zakat: zakat === "unknown" ? "" : zakat === "yes" ? "Yes" : "No",
    consent: normalizeConsented(record.consented) === "yes" ? "recorded" : "not-recorded",
    reviewDate: dateInputValue(record.reviewDate),
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ScholarshipEditDialog({
  record,
  onClose,
}: {
  record: ScholarshipWithId;
  onClose: () => void;
}) {
  const initial = useMemo(() => initialForm(record), [record]);
  const [form, setForm] = useState<FormState>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const requestClose = useCallback(() => {
    if (saving) return;
    if (dirty) {
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  }, [dirty, onClose, saving]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        requestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requestClose]);

  const setText = (key: TextKey, value: string) =>
    setForm((prev) => ({ ...prev, text: { ...prev.text, [key]: value } }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;

    const email = form.text.email.trim();
    if (email !== initial.text.email.trim() && email !== "" && !EMAIL_PATTERN.test(email)) {
      setError("That doesn't look like an email address. Fix it or clear the field.");
      return;
    }
    if (form.reviewDate !== "" && dateInputToTimestamp(form.reviewDate) === null) {
      setError("Enter the review date as a full date, or clear it.");
      return;
    }

    const payload: ScholarshipPatch = {};

    for (const key of TEXT_KEYS) {
      const next = form.text[key].trim();
      if (next === initial.text[key].trim()) continue;
      const asNumber = Number(next);
      payload[key] =
        next === "" ? null : typeof record[key] === "number" && Number.isFinite(asNumber) ? asNumber : next;
    }

    if (form.status !== initial.status) {
      payload.status = form.status === "" ? null : form.status;
    }
    if (form.zakat !== initial.zakat) {
      payload.zakat = form.zakat === "" ? null : form.zakat;
    }
    if (form.reviewDate !== initial.reviewDate) {
      const reviewDate = form.reviewDate === "" ? null : dateInputToTimestamp(form.reviewDate);
      payload.reviewDate = reviewDate && wire.timestamp(reviewDate);
    }
    if (form.consent !== initial.consent) {
      if (form.consent === "recorded") {
        payload.consented = CONSENTED_CANONICAL_VALUE;
        if (record.consentedAt == null) {
          payload.consentedAt = wire.serverTimestamp();
        }
      } else {
        payload.consented = wire.deleteField();
        payload.consentedAt = wire.deleteField();
      }
    }

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateScholarship(record.id, payload);
      onClose();
    } catch (cause) {
      console.error(`Failed to save scholarship ${record.id}:`, cause);
      setError(
        cause instanceof AdminDataError && (cause.status === 401 || cause.status === 403)
          ? "Your account isn't allowed to edit scholarship records."
          : cause instanceof Error
            ? cause.message
            : "Couldn't save those changes."
      );
      setSaving(false);
    }
  }

  const renderText = (
    key: TextKey,
    label: string,
    options: { hint?: string; wide?: boolean; type?: string; autoFocus?: boolean } = {}
  ) => (
    <div className={options.wide ? "sch-field sch-field-wide" : "sch-field"}>
      <label className="ec-label" htmlFor={`sch-${key}`}>
        {label}
      </label>
      <input
        id={`sch-${key}`}
        className="sch-input"
        type={options.type ?? "text"}
        value={form.text[key]}
        autoFocus={options.autoFocus}
        onChange={(event) => setText(key, event.target.value)}
      />
      {options.hint && <p className="ec-hint">{options.hint}</p>}
    </div>
  );

  const renderTextarea = (key: TextKey, label: string) => (
    <div className="sch-field sch-field-wide">
      <label className="ec-label" htmlFor={`sch-${key}`}>
        {label}
      </label>
      <textarea
        id={`sch-${key}`}
        className="sch-input sch-textarea"
        rows={3}
        value={form.text[key]}
        onChange={(event) => setText(key, event.target.value)}
      />
    </div>
  );

  const submitted = formatDate(record.submittedAt);
  const openedAs = [record.firstName, record.lastName].filter(Boolean).join(" ") || record.email;
  const provenance = [openedAs, record.form, submitted && `submitted ${submitted}`].filter(Boolean).join(" · ");
  const reviewOutOfScope =
    form.reviewDate !== "" && !isOnOrAfterCutoff(dateInputToTimestamp(form.reviewDate)?.toMillis() ?? null);
  const cutoffLabel = new Date(Date.parse(SCHOLARSHIP_CUTOFF_ISO)).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div
      className="ec-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="sch-dialog" role="dialog" aria-modal="true" aria-labelledby="sch-dialog-title">
        <form onSubmit={handleSubmit} noValidate>
          <header className="sch-dialog-head">
            <div>
              <h2 id="sch-dialog-title">Edit application</h2>
              {provenance && <p className="sch-dialog-meta">{provenance}</p>}
            </div>
            <button type="button" className="sch-dialog-close" onClick={requestClose} aria-label="Close">
              ×
            </button>
          </header>

          <div className="sch-dialog-body">
            {error && <p className="ec-error">{error}</p>}

            <p className="ec-label sch-section-label">Applicant</p>
            <div className="sch-grid">
              {renderText("firstName", "First name", { autoFocus: true })}
              {renderText("lastName", "Last name")}
              {renderText("email", "Email", {
                type: "email",
                wide: true,
                hint: "Also the key the redeemed FAID discount is matched on — a typo here empties the award columns.",
              })}
              {renderText("phone", "Phone", { type: "tel" })}
              {renderText("age", "Age")}
              {renderText("gender", "Gender")}
              {renderText("employment", "Employment")}
              {renderText("details", "Employment details", {
                wide: true,
                hint: "Free text on the employment question — unrelated to Zakat consent, despite the field name.",
              })}
            </div>

            <p className="ec-label sch-section-label">Review</p>
            <div className="sch-grid">
              {renderText("course", "Program", {
                wide: true,
                hint: 'The program applied to, e.g. "Associates Program - Year 2" — also what the purchased product is matched against.',
              })}

              <div className="sch-field">
                <label className="ec-label" htmlFor="sch-status">
                  Status
                </label>
                <select
                  id="sch-status"
                  className="sch-input"
                  value={form.status}
                  onChange={(event) => {
                    const status = event.target.value;
                    if (isOneOf(STATUS_VALUES, status)) setForm((prev) => ({ ...prev, status }));
                  }}
                >
                  <option value="">Unset</option>
                  <option value="approved">Approved</option>
                  <option value="denied">Denied</option>
                </select>
              </div>

              {renderText("need", "Award", { hint: 'e.g. "75%" — the first number in it is read as the award percentage.' })}

              <div className="sch-field">
                <label className="ec-label" htmlFor="sch-zakat">
                  Zakat-eligible
                </label>
                <select
                  id="sch-zakat"
                  className="sch-input"
                  value={form.zakat}
                  onChange={(event) => {
                    const zakat = event.target.value;
                    if (isOneOf(ZAKAT_VALUES, zakat)) setForm((prev) => ({ ...prev, zakat }));
                  }}
                >
                  <option value="">Unset</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
                <p className="ec-hint">Whether they qualify for Zakat funding — not their consent to it.</p>
              </div>

              <div className="sch-field">
                <label className="ec-label" htmlFor="sch-consent">
                  Zakat consent
                </label>
                <select
                  id="sch-consent"
                  className="sch-input"
                  value={form.consent}
                  onChange={(event) => {
                    const consent = event.target.value;
                    if (isOneOf(CONSENT_VALUES, consent)) setForm((prev) => ({ ...prev, consent }));
                  }}
                >
                  <option value="not-recorded">Not recorded</option>
                  <option value="recorded">Recorded</option>
                </select>
                <p className="ec-hint">
                  Only record this once the applicant has actually agreed. Setting it back to &quot;not recorded&quot;
                  clears their consent and its timestamp.
                </p>
              </div>

              <div className="sch-field">
                <label className="ec-label" htmlFor="sch-reviewDate">
                  Reviewed on
                </label>
                <input
                  id="sch-reviewDate"
                  className="sch-input"
                  type="date"
                  value={form.reviewDate}
                  onChange={(event) => setForm((prev) => ({ ...prev, reviewDate: event.target.value }))}
                />
                {reviewOutOfScope ? (
                  <p className="ec-hint sch-hint-warn">
                    Before the {cutoffLabel} cutoff — saving this drops the application off the list.
                  </p>
                ) : (
                  <p className="ec-hint">Left blank, the list falls back to the submitted date.</p>
                )}
              </div>

              {renderText("reviewedBy", "Reviewed by")}
            </div>

            <p className="ec-label sch-section-label">Notes</p>
            <div className="sch-grid">
              {renderTextarea("reason", "Reason")}
              {renderTextarea("interest", "Interest")}
              {renderTextarea("comments", "Comments")}
            </div>
          </div>

          <footer className="sch-dialog-foot">
            {confirmingDiscard ? (
              <>
                <p className="sch-discard-prompt">Discard your changes?</p>
                <button type="button" className="ec-btn" onClick={() => setConfirmingDiscard(false)}>
                  Keep editing
                </button>
                <button type="button" className="ec-btn sch-btn-danger" onClick={onClose}>
                  Discard
                </button>
              </>
            ) : (
              <>
                {dirty && <p className="sch-dirty-note">Unsaved changes</p>}
                <button type="button" className="ec-btn" onClick={requestClose} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="ec-btn ec-btn-primary" disabled={saving || !dirty}>
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </>
            )}
          </footer>
        </form>
      </div>
    </div>
  );
}
