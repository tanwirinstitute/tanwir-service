import type { BrowserAgent } from "@newrelic/browser-agent/loaders/browser-agent";

export interface BrowserMonitoringConfig {
  licenseKey: string;
  applicationID: string;
  accountID: string;
  trustKey: string;
  beacon: string;
  appVersion?: string;
}

const NEW_RELIC_US_BEACON = "bam.nr-data.net";

let agent: BrowserAgent | null = null;

function safely(action: (active: BrowserAgent) => void): void {
  if (!agent) return;
  try {
    action(agent);
  } catch (error) {
    console.error("Browser monitoring call failed:", error);
  }
}

export function readBrowserMonitoringConfig(): BrowserMonitoringConfig | null {
  const licenseKey = process.env.NEXT_PUBLIC_NEW_RELIC_BROWSER_LICENSE_KEY;
  const applicationID = process.env.NEXT_PUBLIC_NEW_RELIC_APPLICATION_ID;
  const accountID = process.env.NEXT_PUBLIC_NEW_RELIC_ACCOUNT_ID;
  if (!licenseKey || !applicationID || !accountID) return null;
  return {
    licenseKey,
    applicationID,
    accountID,
    trustKey: process.env.NEXT_PUBLIC_NEW_RELIC_TRUST_KEY || accountID,
    beacon: process.env.NEXT_PUBLIC_NEW_RELIC_BEACON || NEW_RELIC_US_BEACON,
    appVersion: process.env.NEXT_PUBLIC_APP_VERSION || undefined,
  };
}

export function registerBrowserAgent(active: BrowserAgent, config: BrowserMonitoringConfig): void {
  agent = active;
  const version = config.appVersion;
  if (version) {
    safely((a) => {
      a.setApplicationVersion(version);
    });
  }
}

export function identifyUser(user: { id: string; email: string | null }): void {
  safely((a) => {
    a.setUserId(user.id);
    a.setCustomAttribute("userEmail", user.email, true);
  });
}

export function clearUser(): void {
  safely((a) => {
    a.setUserId(null);
    a.setCustomAttribute("userEmail", null, true);
  });
}
