import { metrics } from "@opentelemetry/api";

/**
 * App meter. Instruments created off this only export once
 * `registerNodeOtel` (@tanwir/shared/otel) has installed a real meter
 * provider (i.e. the GRAFANA_OTLP_* trio is set); otherwise they record into
 * the API's no-op provider and cost nothing.
 */
const meter = metrics.getMeter("tanwir-admin");

/** POST /api/auth/session attempts, tagged with the outcome — the "who" of a
 * successful login lives on the request span (`enduser.id`/`enduser.email`),
 * not on this counter, so it stays a cheap low-cardinality metric. */
export const loginCounter = meter.createCounter("admin.login", {
  description: "POST /api/auth/session outcomes",
});

// Course/contact sync and Email Console metrics moved to the api service
// (api/src/lib/telemetry.ts) along with the code they measure.
