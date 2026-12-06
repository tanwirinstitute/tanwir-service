import { metrics } from "@opentelemetry/api";

/**
 * App meter. Instruments created off this only export once
 * `registerNodeOtel` (@tanwir/shared/otel) has installed a real meter
 * provider (i.e. the GRAFANA_OTLP_* trio is set); otherwise they record into
 * the API's no-op provider and cost nothing.
 */
const meter = metrics.getMeter("tanwir-api");

/**
 * Squarespace discount-code creations via POST /api/discount-codes, tagged
 * with the outcome (`created`, `rejected` = Squarespace 4xx, `error` =
 * anything else).
 */
export const discountCreateCounter = meter.createCounter("api.discount_code.create", {
  description: "Discount code creation attempts",
});

/**
 * Moved here from admin (Dec 2026) with admin.* names kept so existing
 * Grafana panels keep working; only the service label changes.
 */

/** Squarespace course-sync runs (cron + manual), tagged with the outcome. */
export const syncRunCounter = meter.createCounter("admin.course_sync.run", {
  description: "POST /api/sync/courses invocations",
});

/** Course docs written per successful sync run — a flatline spots a broken cron. */
export const syncCoursesWritten = meter.createHistogram("admin.course_sync.courses_written", {
  description: "Course records written in one sync run",
});

/** Contact warehouse sync runs (students -> contacts), tagged with the outcome. */
export const contactSyncRunCounter = meter.createCounter("admin.contact_sync.run", {
  description: "POST /api/sync/contacts invocations",
});

/** Contact docs written per successful sync run. */
export const contactSyncContactsWritten = meter.createHistogram("admin.contact_sync.contacts_written", {
  description: "Contact records written in one sync run",
});

/** Email Console blast batches handed to the emailer service, tagged with the outcome. */
export const blastBatchCounter = meter.createCounter("admin.email.blast_batch", {
  description: "Batches sent via POST /api/email/send-blast",
});
