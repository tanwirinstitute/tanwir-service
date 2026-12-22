import { NextRequest, NextResponse } from "next/server";
import { hasValidBearerToken, requireBearerToken } from "@tanwir/shared/auth";
import { getAdminAuth, getDb } from "./firebase";

export function requireAuth(request: NextRequest) {
  return requireBearerToken(request, process.env.SYNC_API_TOKEN);
}

export type Caller =
  | { kind: "service" }
  | { kind: "user"; uid: string; email: string | null; name: string | null };

export type AdminUser = Extract<Caller, { kind: "user" }>;

const ADMINISTRATORS_COLLECTION = "administrators";

const AUTHORIZED_TTL_MS = 5 * 60 * 1000;
const authorizedCache = new Map<string, { authorized: boolean; checkedAt: number }>();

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
    name: typeof decoded.name === "string" ? decoded.name : null,
  };
}

export async function authenticateUser(request: NextRequest): Promise<AdminUser | NextResponse> {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;
  if (caller.kind !== "user") return unauthorized(403, "a signed-in admin is required");
  return caller;
}
