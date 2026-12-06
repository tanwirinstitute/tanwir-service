import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { resolveQrLink } from "@/server/qrLinks";

export const dynamic = "force-dynamic";

/**
 * GET /api/qr-codes/{slug}/resolve: where a printed QR code currently points
 * (and counts the scan). Called by admin's public /qr/{slug} redirect, which
 * is the URL printed in every code; service token only.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  const { slug } = await params;
  try {
    return NextResponse.json({ success: true, targetUrl: await resolveQrLink(slug.toLowerCase()) });
  } catch (error) {
    console.error(`Failed to resolve QR link "${slug}":`, error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
