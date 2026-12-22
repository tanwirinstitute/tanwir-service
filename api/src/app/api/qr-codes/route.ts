import { NextRequest, NextResponse } from "next/server";
import { createQrLinkRequestSchema } from "@tanwir/shared/types/qr";
import { errorMessage } from "@tanwir/shared/errors";
import { authenticateUser } from "@/lib/auth";
import { parseBody } from "@tanwir/shared/http";
import { createQrLink, listQrLinks, QrLinkError } from "@/server/qrLinks";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  try {
    const links = await listQrLinks();
    return NextResponse.json({ success: true, links });
  } catch (error) {
    console.error("Failed to list QR links:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load QR links", error: errorMessage(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const body = await parseBody(request, createQrLinkRequestSchema);
  if (!body.ok) return body.response;

  try {
    const link = await createQrLink({
      label: body.data.label,
      targetUrl: body.data.targetUrl,
      slug: body.data.slug,
      design: body.data.design,
      createdBy: { uid: session.uid, email: session.email, name: session.name },
    });
    return NextResponse.json({ success: true, link });
  } catch (error) {
    if (error instanceof QrLinkError) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    console.error("Failed to create QR link:", error);
    return NextResponse.json(
      { success: false, message: "Failed to create QR link", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
