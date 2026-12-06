/**
 * Server-side client for the api service, which owns every Firestore and
 * Squarespace call (api/src). Admin's server only uses it for what has to
 * happen before the browser can call the api itself: the login allow-list
 * check and server-rendered pages. Authenticates with SYNC_API_TOKEN, which
 * never leaves this server.
 */
const API_URL = (process.env.TANWIR_API_URL || "https://api.tanwir.institute").replace(/\/$/, "");

export class TanwirApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

/** Calls the api with the service token; resolves to the JSON body or throws TanwirApiError. */
export async function callTanwirApi<T>(path: string): Promise<T> {
  const token = process.env.SYNC_API_TOKEN;
  if (!token) throw new Error("SYNC_API_TOKEN is not set");
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new TanwirApiError(json?.message ?? `Tanwir API responded ${response.status}`, response.status);
  }
  return json as T;
}

/** Whether `uid` is in authorizedUsers/ (checked by the api). */
export async function isAuthorizedAdmin(uid: string): Promise<boolean> {
  const { authorized } = await callTanwirApi<{ authorized: boolean }>(`/api/auth/authorized/${encodeURIComponent(uid)}`);
  return authorized;
}
