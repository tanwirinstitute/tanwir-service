import { NextResponse } from "next/server";
import { callTanwirApi } from "@/server/tanwirApi";
import { z } from "zod";

const resolveResponseSchema = z.object({ targetUrl: z.string().nullable() });

export const dynamic = "force-dynamic";

const FALLBACK_URL = "https://tanwir.institute";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  let targetUrl: string | null = null;
  try {
    ({ targetUrl } = await callTanwirApi(
      `/api/qr-codes/${encodeURIComponent(slug.toLowerCase())}/resolve`,
      resolveResponseSchema
    ));
  } catch (error) {
    console.error(`Failed to resolve QR link "${slug}":`, error);
  }

  return NextResponse.redirect(targetUrl ?? FALLBACK_URL, {
    status: 302,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
