/**
 * Email Console wire types, shared by the api (api/src/server/recipients.ts,
 * emailHistory.ts) and the admin Email Console.
 */

export interface Recipient {
  email: string;
  name: string | null;
}

export interface SectionCatalogEntry {
  academicYear: string;
  semester: string;
}

export interface CourseCatalogEntry {
  /** `${displayName}__${academicYear}` — stable key for the dropdown's value/React key. */
  key: string;
  /** Term wording stripped out — see normalizeCourseName. */
  displayName: string;
  academicYear: string;
  /**
   * Raw Squarespace productName values collapsed into this group. Some
   * recurring courses get synced under more than one productId within the
   * same year with the term spelled out right in the name itself (e.g. "The
   * Journey - Fall Session" vs "The Journey - Full Year") — same course,
   * different literal name — needed here so resolveRecipients can match all
   * of them.
   */
  productNames: string[];
}

export interface EventCatalogEntry {
  /**
   * Keyed by productId, not name: recurring events like "Annual Arafat
   * Program" are recreated as a new Squarespace product each year, so the
   * productId is what tells this year's registrants from last year's.
   */
  productId: string;
  productName: string;
  registrations: number;
  /** Most recent registeredOn — newest events sort first. */
  lastRegisteredOn: string;
}

export type Audience =
  | { type: "all" }
  | { type: "course"; productNames?: string[]; academicYear?: string; semester?: string }
  | { type: "event"; productId: string };

export type SendStatus = "completed" | "partial" | "failed";

export interface HistoryRecipient {
  email: string;
  name: string | null;
  status: "sent" | "failed";
  error?: string;
}

export interface HistoryActor {
  uid: string;
  email: string | null;
  name: string | null;
}

/** Full stored record, including the heavy fields (every recipient + the
 * message body) used to power a retry. */
export interface EmailSendRecord {
  id: string;
  createdAt: string | null;
  createdBy: HistoryActor;
  subject: string;
  bodyHtml: string;
  audienceLabel: string;
  totalRecipients: number;
  sent: number;
  failed: number;
  status: SendStatus;
  /** id of the send this one retried, or null for an original send. */
  retryOf: string | null;
  recipients: HistoryRecipient[];
  /** true when the stored recipient list was truncated at MAX_STORED_RECIPIENTS. */
  recipientsTruncated: boolean;
}

/** Lightweight row for the history list — drops `bodyHtml` and the full
 * recipient roster, keeping only the failures (what the UI shows and what a
 * retry acts on). */
export interface EmailSendSummary {
  id: string;
  createdAt: string | null;
  createdBy: HistoryActor;
  subject: string;
  audienceLabel: string;
  totalRecipients: number;
  sent: number;
  failed: number;
  status: SendStatus;
  retryOf: string | null;
  failedRecipients: HistoryRecipient[];
  recipientsTruncated: boolean;
}
