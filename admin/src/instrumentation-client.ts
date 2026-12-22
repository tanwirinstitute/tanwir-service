import { faro, getWebInstrumentations, initializeFaro } from "@grafana/faro-web-sdk";

const collectorUrl = process.env.NEXT_PUBLIC_FARO_COLLECTOR_URL;

if (collectorUrl && typeof window !== "undefined") {
  try {
    initializeFaro({
      url: collectorUrl,
      app: {
        name: process.env.NEXT_PUBLIC_FARO_APP_NAME || "tanwir-admin",
        version: process.env.NEXT_PUBLIC_APP_VERSION || undefined,
        environment: process.env.NEXT_PUBLIC_FARO_ENVIRONMENT || "production",
      },
      instrumentations: getWebInstrumentations(),
    });
  } catch (err) {
    console.error("Faro init failed:", err);
  }
}

export function onRouterTransitionStart(
  url: string,
  navigationType: "push" | "replace" | "traverse"
) {
  try {
    faro?.api?.pushEvent("route_change", { url, navigationType });
  } catch {
  }
}
