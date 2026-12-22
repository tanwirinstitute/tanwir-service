import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { resolveQrLink } from "@/server/qrLinks";
import { errorMessage } from "@tanwir/shared/errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  const { slug } = await params;
  try {
    return NextResponse.json({ success: true, targetUrl: await resolveQrLink(slug.toLowerCase()) });
  } catch (error) {
    console.error(`Failed to resolve QR link "${slug}":`, error);
    return NextResponse.json({ success: false, message: errorMessage(error) }, { status: 500 });
  }
}
