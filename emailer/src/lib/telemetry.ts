import { metrics } from "@opentelemetry/api";

const meter = metrics.getMeter("tanwir-emailer");

export const gmailSendCounter = meter.createCounter("email.gmail.send", {
  description: "Individual Gmail send attempts from POST /api/send-blast-email",
});

export const gmailSendDuration = meter.createHistogram("email.gmail.send.duration", {
  description: "Wall-clock duration of a single Gmail send",
  unit: "ms",
});
