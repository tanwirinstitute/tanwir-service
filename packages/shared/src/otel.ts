import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { AggregationTemporality, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { registerOTel, type Configuration } from "@vercel/otel";

const NEW_RELIC_US_OTLP_ENDPOINT = "https://otlp.nr-data.net";
const NEW_RELIC_ATTRIBUTE_VALUE_LIMIT = "4095";

interface NewRelicOtlpTarget {
  endpoint: string;
  headers: Record<string, string>;
}

function resolveNewRelicTarget(): NewRelicOtlpTarget | null {
  const licenseKey = process.env.NEW_RELIC_LICENSE_KEY;
  if (!licenseKey) return null;

  const endpoint = (process.env.NEW_RELIC_OTLP_ENDPOINT || NEW_RELIC_US_OTLP_ENDPOINT).replace(/\/+$/, "");
  return { endpoint, headers: { "api-key": licenseKey } };
}

function buildOtelConfig(serviceName: string): Configuration {
  const attributes = {
    "service.namespace": "tanwir",
    "deployment.environment.name":
      process.env.OTEL_DEPLOYMENT_ENVIRONMENT ?? process.env.NODE_ENV ?? "development",
  };

  const target = resolveNewRelicTarget();
  if (!target) return { serviceName, attributes };

  process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||= target.endpoint;
  process.env.OTEL_EXPORTER_OTLP_PROTOCOL ||= "http/protobuf";
  process.env.OTEL_EXPORTER_OTLP_HEADERS ||= `api-key=${target.headers["api-key"]}`;
  process.env.OTEL_EXPORTER_OTLP_COMPRESSION ||= "gzip";
  process.env.OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT ||= NEW_RELIC_ATTRIBUTE_VALUE_LIMIT;
  process.env.OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT ||= NEW_RELIC_ATTRIBUTE_VALUE_LIMIT;

  const metricExporter = new OTLPMetricExporter({
    url: `${target.endpoint}/v1/metrics`,
    headers: target.headers,
    temporalityPreference: AggregationTemporality.DELTA,
  });

  return {
    serviceName,
    attributes,
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: metricExporter,
        exportIntervalMillis: 60_000,
      }),
    ],
  };
}

export function registerNodeOtel(serviceName: string): void {
  registerOTel(buildOtelConfig(serviceName));
}
