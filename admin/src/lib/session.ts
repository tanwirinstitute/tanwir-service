import { cache } from "react";
import { cookies } from "next/headers";
import { getAdminAuth } from "@/lib/firebase";
import { isAuthorizedAdmin } from "@/server/tanwirApi";

/**
 * Name of the httpOnly session cookie. `__session` is the one cookie name
 * every common Next.js host (Netlify included) forwards to SSR / route
 * handlers by default, so it's the safe choice for a Firebase session cookie.
 */
export const SESSION_COOKIE_NAME = "__session";

/** 5 days — well under Firebase's 14-day session-cookie ceiling. */
export const SESSION_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;

export interface AdminSession {
  uid: string;
  email: string | null;
  name: string | null;
}

/**
 * Every page navigation is server-rendered and gated on the session, and a
 * full check is two network calls (Firebase Auth revocation check, then the
 * api's administrators lookup) — often the slowest part of opening a page.
 * A cookie that passed is trusted for this long per server instance, the
 * same window the api already uses for its administrators lookup
 * (api/src/lib/auth.ts), so removing an admin or revoking their session
 * takes effect within 5 minutes. Expiry is still checked on every request.
 */
const VERIFIED_TTL_MS = 5 * 60 * 1000;
const verifiedSessions = new Map<string, { session: AdminSession; expiresAt: number; checkedAt: number }>();

function rememberSession(cookie: string, session: AdminSession, expiresAt: number) {
  const now = Date.now();
  for (const [key, entry] of verifiedSessions) {
    if (now - entry.checkedAt >= VERIFIED_TTL_MS || now >= entry.expiresAt) verifiedSessions.delete(key);
  }
  verifiedSessions.set(cookie, { session, expiresAt, checkedAt: now });
}

/**
 * Verifies the request's Firebase session cookie and confirms the user is
 * still listed in `administrators/{uid}`. Returns null (never throws) when
 * there's no cookie, it's invalid/expired/revoked, or the user isn't
 * authorized. Wrapped in React `cache` so a single request that checks the
 * session in both the page and a nested component only does the work once.
 */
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
    // checkRevoked: true also rejects the cookie right after a sign-out /
    // token revocation, not just on expiry.
    const decoded = await getAdminAuth().verifySessionCookie(cookie, true);
    if (!(await isAuthorizedAdmin(decoded.uid))) return null;

    const session = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: (decoded.name as string | undefined) ?? null,
    };
    rememberSession(cookie, session, decoded.exp * 1000);
    return session;
  } catch {
    return null;
  }
});
