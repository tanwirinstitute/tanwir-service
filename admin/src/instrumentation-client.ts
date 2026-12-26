import { BrowserAgent } from "@newrelic/browser-agent/loaders/browser-agent";
import { readBrowserMonitoringConfig, registerBrowserAgent } from "@/lib/browserMonitoring";

const config = readBrowserMonitoringConfig();

if (config && typeof window !== "undefined") {
  try {
    const agent = new BrowserAgent({
      init: {
        browser_consent_mode: { enabled: false },
        privacy: { cookies_enabled: true },
        distributed_tracing: { enabled: true },
        performance: { capture_measures: true },
        ajax: { deny_list: [config.beacon], capture_payloads: "none" },
      },
      info: {
        beacon: config.beacon,
        errorBeacon: config.beacon,
        licenseKey: config.licenseKey,
        applicationID: config.applicationID,
        sa: 1,
      },
      loader_config: {
        accountID: config.accountID,
        trustKey: config.trustKey,
        agentID: config.applicationID,
        licenseKey: config.licenseKey,
        applicationID: config.applicationID,
      },
    });
    registerBrowserAgent(agent, config);
  } catch (error) {
    console.error("New Relic browser agent failed to start:", error);
  }
}
