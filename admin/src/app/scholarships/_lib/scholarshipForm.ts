import { Timestamp } from "firebase/firestore";
import { errorMessage, type Thrown } from "@tanwir/shared/errors";
import {
  SCHOLARSHIP_TEXT_KEYS,
  type ScholarshipPatch,
  type ScholarshipTextKey,
} from "@tanwir/shared/types/scholarship";
import { AdminDataError, isAuthFailure, wire } from "@/lib/adminDataShared";
import { formatDate, toDateInputValue } from "@/lib/format";
import { displayName } from "@/lib/people";
import {
  CONSENTED_CANONICAL_VALUE,
  isOnOrAfterCutoff,
  normalizeConsented,
  normalizeStatus,
  normalizeZakat,
  SCHOLARSHIP_CUTOFF_ISO,
} from "./scholarshipMatching";
import type { ScholarshipWithId } from "./scholarships";

export const STATUS_VALUES = ["", "approved", "denied"] as const;
export const ZAKAT_VALUES = ["", "Yes", "No"] as const;
export const CONSENT_VALUES = ["recorded", "not-recorded"] as const;

export interface ScholarshipFormState {
  text: Record<ScholarshipTextKey, string>;
  status: (typeof STATUS_VALUES)[number];
  zakat: (typeof ZAKAT_VALUES)[number];
  consent: (typeof CONSENT_VALUES)[number];
  reviewDate: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const CUTOFF_LABEL = formatDate(SCHOLARSHIP_CUTOFF_ISO);

function textOf(value: string | number | null | undefined): string {
  return value == null ? "" : String(value);
}

function dateInputToTimestamp(value: string): Timestamp | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return Timestamp.fromDate(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function toFormState(record: ScholarshipWithId): ScholarshipFormState {
  const status = normalizeStatus(record.status);
  const zakat = normalizeZakat(record.zakat);
  return {
    text: {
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
    },
    status: status === "unknown" ? "" : status,
    zakat: zakat === "unknown" ? "" : zakat === "yes" ? "Yes" : "No",
    consent: normalizeConsented(record.consented) === "yes" ? "recorded" : "not-recorded",
    reviewDate: toDateInputValue(record.reviewDate),
  };
}

export function isFormDirty(form: ScholarshipFormState, initial: ScholarshipFormState): boolean {
  return JSON.stringify(form) !== JSON.stringify(initial);
}

export function validateScholarshipForm(form: ScholarshipFormState, initial: ScholarshipFormState): string | null {
  const email = form.text.email.trim();
  if (email !== initial.text.email.trim() && email !== "" && !EMAIL_PATTERN.test(email)) {
    return "That doesn't look like an email address. Fix it or clear the field.";
  }
  if (form.reviewDate !== "" && dateInputToTimestamp(form.reviewDate) === null) {
    return "Enter the review date as a full date, or clear it.";
  }
  return null;
}

export function buildScholarshipPatch(
  form: ScholarshipFormState,
  initial: ScholarshipFormState,
  record: ScholarshipWithId
): ScholarshipPatch | null {
  const patch: ScholarshipPatch = {};

  for (const key of SCHOLARSHIP_TEXT_KEYS) {
    const next = form.text[key].trim();
    if (next === initial.text[key].trim()) continue;
    const asNumber = Number(next);
    patch[key] = next === "" ? null : typeof record[key] === "number" && Number.isFinite(asNumber) ? asNumber : next;
  }

  if (form.status !== initial.status) patch.status = form.status === "" ? null : form.status;
  if (form.zakat !== initial.zakat) patch.zakat = form.zakat === "" ? null : form.zakat;
  if (form.reviewDate !== initial.reviewDate) {
    const reviewDate = form.reviewDate === "" ? null : dateInputToTimestamp(form.reviewDate);
    patch.reviewDate = reviewDate && wire.timestamp(reviewDate);
  }
  if (form.consent !== initial.consent) {
    if (form.consent === "recorded") {
      patch.consented = CONSENTED_CANONICAL_VALUE;
      if (record.consentedAt == null) patch.consentedAt = wire.serverTimestamp();
    } else {
      patch.consented = wire.deleteField();
      patch.consentedAt = wire.deleteField();
    }
  }

  return Object.keys(patch).length === 0 ? null : patch;
}

export function saveErrorMessage(cause: Thrown): string {
  return cause instanceof AdminDataError && isAuthFailure(cause)
    ? "Your account isn't allowed to edit scholarship records."
    : errorMessage(cause);
}

export function isReviewOutOfScope(form: ScholarshipFormState): boolean {
  return form.reviewDate !== "" && !isOnOrAfterCutoff(dateInputToTimestamp(form.reviewDate)?.toMillis() ?? null);
}

export function describeProvenance(record: ScholarshipWithId): string {
  const submitted =
    record.submittedAt && typeof record.submittedAt === "object" ? formatDate(record.submittedAt) : null;
  return [displayName(record), record.form, submitted && `submitted ${submitted}`].filter(Boolean).join(" · ");
}
