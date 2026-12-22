import { cache } from "react";
import { cookies } from "next/headers";
import { getAdminAuth } from "@/lib/firebase";
import { isAuthorizedAdmin } from "@/server/tanwirApi";

export const SESSION_COOKIE_NAME = "__session";

export const SESSION_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;

export interface AdminSession {
  uid: string;
  email: string | null;
  name: string | null;
}

const VERIFIED_TTL_MS = 5 * 60 * 1000;
const verifiedSessions = new Map<string, { session: AdminSession; expiresAt: number; checkedAt: number }>();

function rememberSession(cookie: string, session: AdminSession, expiresAt: number) {
  const now = Date.now();
  for (const [key, entry] of verifiedSessions) {
    if (now - entry.checkedAt >= VERIFIED_TTL_MS || now >= entry.expiresAt) verifiedSessions.delete(key);
  }
  verifiedSessions.set(cookie, { session, expiresAt, checkedAt: now });
}

export const verifySession = cache(async (): Promise<AdminSession | null> => {
  const cookie = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!cookie) return null;

  const remembered = verifiedSessions.get(cookie);
  if (remembered) {
    const now = Date.now();
    if (now - remembered.checkedAt < VERIFIED_TTL_MS && now < remembered.expiresAt) return remembered.session;
    verifiedSessions.delete(cookie);
  }

  try {
    const decoded = await getAdminAuth().verifySessionCookie(cookie, true);
    if (!(await isAuthorizedAdmin(decoded.uid))) return null;

    const session = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: typeof decoded.name === "string" ? decoded.name : null,
    };
    rememberSession(cookie, session, decoded.exp * 1000);
    return session;
  } catch {
    return null;
  }
});
