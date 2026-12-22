import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { AggregationTemporality, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { registerOTel, type Configuration } from "@vercel/otel";

interface GrafanaOtlpTarget {
  endpoint: string;
  headers: Record<string, string>;
}

function resolveTarget(): GrafanaOtlpTarget | null {
  const endpoint = process.env.GRAFANA_OTLP_ENDPOINT?.replace(/\/+$/, "");
  const instanceId = process.env.GRAFANA_OTLP_INSTANCE_ID;
  const token = process.env.GRAFANA_OTLP_TOKEN;
  if (!endpoint || !instanceId || !token) return null;

  const auth = Buffer.from(`${instanceId}:${token}`).toString("base64");
  return { endpoint, headers: { Authorization: `Basic ${auth}` } };
}

function buildOtelConfig(serviceName: string): Configuration {
  const attributes = {
    "service.namespace": "tanwir",
    "deployment.environment.name":
      process.env.OTEL_DEPLOYMENT_ENVIRONMENT ?? process.env.NODE_ENV ?? "development",
  };

  const target = resolveTarget();
  if (!target) return { serviceName, attributes };

  process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||= target.endpoint;
  process.env.OTEL_EXPORTER_OTLP_PROTOCOL ||= "http/protobuf";
  process.env.OTEL_EXPORTER_OTLP_HEADERS ||= `Authorization=${target.headers.Authorization}`;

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
