/**
 * Server-side client for the api service's cached admin data
 * (api/src/lib/adminData.ts). The api is the only reader of the admin
 * collections; the browser reaches it through admin's own session-gated
 * /api/data routes, so SYNC_API_TOKEN never leaves the server.
 */
const API_URL = (process.env.TANWIR_API_URL || "https://api.tanwir.institute").replace(/\/$/, "");

export async function callTanwirApi(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  const token = process.env.SYNC_API_TOKEN;
  if (!token) throw new Error("SYNC_API_TOKEN is not set");
  return fetch(`${API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
}

/**
 * Tells the api to reload datasets after a sync wrote to Firestore. Never
 * throws: a failed reload only leaves the cache stale until the next one,
 * which shouldn't fail the sync that already succeeded.
 */
export async function reloadAdminData(datasets: string[]): Promise<void> {
  try {
    const response = await callTanwirApi("/api/admin-data/reload", { method: "POST", body: { datasets } });
    if (!response.ok) console.error(`Admin data reload failed: ${response.status} ${await response.text()}`);
  } catch (error) {
    console.error("Admin data reload failed:", error);
  }
}
