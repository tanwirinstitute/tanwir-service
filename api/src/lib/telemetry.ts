import { metrics } from "@opentelemetry/api";

const meter = metrics.getMeter("tanwir-api");

export const discountCreateCounter = meter.createCounter("api.discount_code.create", {
  description: "Discount code creation attempts",
});

export const syncRunCounter = meter.createCounter("admin.course_sync.run", {
  description: "POST /api/sync/courses invocations",
});

export const syncCoursesWritten = meter.createHistogram("admin.course_sync.courses_written", {
  description: "Course records written in one sync run",
});

export const contactSyncRunCounter = meter.createCounter("admin.contact_sync.run", {
  description: "POST /api/sync/contacts invocations",
});

export const contactSyncContactsWritten = meter.createHistogram("admin.contact_sync.contacts_written", {
  description: "Contact records written in one sync run",
});

export const blastBatchCounter = meter.createCounter("admin.email.blast_batch", {
  description: "Batches sent via POST /api/email/send-blast",
});
