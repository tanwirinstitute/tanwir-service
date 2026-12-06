import type { QrDesign } from "../qrDesign";

/**
 * Dynamic QR link records, served by api/src/server/qrLinks.ts.
 */

export interface QrLinkActor {
  uid: string;
  email: string | null;
  name: string | null;
}

export interface QrLinkRecord {
  /** Doc id == slug — the immutable path segment encoded in the QR code. */
  slug: string;
  /** Admin-facing name ("Fall Open House flyer"), never shown to scanners. */
  label: string;
  /** Where a scan currently redirects. The one field meant to change. */
  targetUrl: string;
  /** How the code is drawn (frame, pattern, corners, logo). Purely visual:
   * changing it never changes what the code encodes, but already-printed
   * copies keep their old look. */
  design: QrDesign;
  scanCount: number;
  lastScannedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: QrLinkActor;
}
