import { NextRequest, NextResponse } from "next/server";

/**
 * CORS for the admin dashboard, which calls this service straight from the
 * browser (see lib/auth.ts authenticate). Origins come from ADMIN_ORIGINS
 * (comma-separated); defaults cover production and local admin dev.
 */
const ALLOWED_ORIGINS = new Set(
  (process.env.ADMIN_ORIGINS || "https://admin.tanwir.institute,http://localhost:3003")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "600",
};

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = ALLOWED_ORIGINS.has(origin);

  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: allowed ? 204 : 403,
      headers: allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin", ...CORS_HEADERS } : {},
    });
  }

  const response = NextResponse.next();
  if (allowed) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
    for (const [key, value] of Object.entries(CORS_HEADERS)) response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
