import { NextRequest, NextResponse } from "next/server";

const ZONE_ORIGINS: Record<string, string | undefined> = {
  email: process.env.EMAIL_ORIGIN,
  admin: process.env.ADMIN_ORIGIN,
  api: process.env.API_ORIGIN,
};

export function proxy(request: NextRequest) {
  const host = request.headers.get("host") || "";
  const subdomain = host.split(".")[0];
  const target = ZONE_ORIGINS[subdomain];

  if (!target) {
    return NextResponse.next();
  }

  const url = new URL(request.nextUrl.pathname + request.nextUrl.search, target);
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
