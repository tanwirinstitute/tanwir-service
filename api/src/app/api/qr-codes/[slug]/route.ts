import { NextRequest, NextResponse } from "next/server";
import { updateQrLinkRequestSchema } from "@tanwir/shared/types/qr";
import { authenticateUser } from "@/lib/auth";
import { parseBody } from "@tanwir/shared/http";
import { deleteQrLink, normalizeSlug, QrLinkError, updateQrLink } from "@/server/qrLinks";
import { errorMessage } from "@tanwir/shared/errors";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const body = await parseBody(request, updateQrLinkRequestSchema);
  if (!body.ok) return body.response;

  try {
    const slug = normalizeSlug((await params).slug);
    const link = await updateQrLink(slug, body.data);
    return NextResponse.json({ success: true, link });
  } catch (error) {
    if (error instanceof QrLinkError) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    console.error("Failed to update QR link:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update QR link", error: errorMessage(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  try {
    const slug = normalizeSlug((await params).slug);
    await deleteQrLink(slug);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof QrLinkError) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    console.error("Failed to delete QR link:", error);
    return NextResponse.json(
      { success: false, message: "Failed to delete QR link", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
