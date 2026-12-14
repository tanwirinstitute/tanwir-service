import { NextRequest, NextResponse } from "next/server";
import { hasValidBearerToken, requireBearerToken } from "@tanwir/shared/auth";
import { getAdminAuth, getDb } from "./firebase";

/**
 * Service-to-service only: the shared SYNC_API_TOKEN secret (GitHub cron,
 * admin's server, discount-code callers). Must match SYNC_API_TOKEN in
 * admin/.env. Callers send `Authorization: Bearer <token>`.
 */
export function requireAuth(request: NextRequest) {
  return requireBearerToken(request, process.env.SYNC_API_TOKEN);
}

export type Caller =
  | { kind: "service" }
  | { kind: "user"; uid: string; email: string | null; name: string | null };

export type AdminUser = Extract<Caller, { kind: "user" }>;

/**
 * The admin dashboard's allow-list: one doc per admin, keyed by Firebase uid.
 * Deliberately separate from authorizedUsers/, which the student app shares
 * and where users can create their own doc — membership there must never
 * grant dashboard access. Clients can't write this collection
 * (firestore.rules); add or remove admins from the Firebase console or
 * api/scripts/migrate-administrators.mjs.
 */
const ADMINISTRATORS_COLLECTION = "administrators";

/**
 * How long an administrators lookup is trusted per server instance. Removing
 * someone from administrators takes effect within this window (their
 * Firebase ID token itself also expires hourly).
 */
const AUTHORIZED_TTL_MS = 5 * 60 * 1000;
const authorizedCache = new Map<string, { authorized: boolean; checkedAt: number }>();

/** Whether `uid` is listed in administrators/ (the admin dashboard's allow-list). */
export async function isAdministrator(uid: string): Promise<boolean> {
  const cached = authorizedCache.get(uid);
  if (cached && Date.now() - cached.checkedAt < AUTHORIZED_TTL_MS) return cached.authorized;
  const authorized = (await getDb().collection(ADMINISTRATORS_COLLECTION).doc(uid).get()).exists;
  authorizedCache.set(uid, { authorized, checkedAt: Date.now() });
  return authorized;
}

function unauthorized(status: 401 | 403, message: string) {
  return NextResponse.json({ success: false, message }, { status });
}

/**
 * Accepts either the service token or a signed-in admin's Firebase ID token
 * (the admin dashboard calls this service straight from the browser with
 * `Authorization: Bearer <idToken>`). Returns the caller, or a 401/403
 * response to send back.
 */
export async function authenticate(request: NextRequest): Promise<Caller | NextResponse> {
  if (hasValidBearerToken(request, process.env.SYNC_API_TOKEN)) return { kind: "service" };

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return unauthorized(401, "unauthorized");

  let decoded;
  try {
    decoded = await getAdminAuth().verifyIdToken(token);
  } catch {
    return unauthorized(401, "unauthorized");
  }
  if (!(await isAdministrator(decoded.uid))) return unauthorized(403, "not_authorized");

  return {
    kind: "user",
    uid: decoded.uid,
    email: decoded.email ?? null,
    name: (decoded.name as string | undefined) ?? null,
  };
}

/** Like authenticate, but only a signed-in admin (actions recorded as someone, e.g. email sends). */
export async function authenticateUser(request: NextRequest): Promise<AdminUser | NextResponse> {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;
  if (caller.kind !== "user") return unauthorized(403, "a signed-in admin is required");
  return caller;
}
