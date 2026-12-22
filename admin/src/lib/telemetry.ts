import { metrics } from "@opentelemetry/api";

const meter = metrics.getMeter("tanwir-admin");

export const loginCounter = meter.createCounter("admin.login", {
  description: "POST /api/auth/session outcomes",
});

