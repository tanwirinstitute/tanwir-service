import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

export function hasValidBearerToken(request: NextRequest, expected: string | undefined): boolean {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  const provided = match ? match[1] : null;

  if (!expected || !provided) {
    return false;
  }

  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);

  return providedBuf.length === expectedBuf.length && timingSafeEqual(providedBuf, expectedBuf);
}

export function requireBearerToken(request: NextRequest, expected: string | undefined): NextResponse | null {
  return hasValidBearerToken(request, expected)
    ? null
    : NextResponse.json({ success: false, message: "unauthorized" }, { status: 401 });
}
