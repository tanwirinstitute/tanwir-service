import { NextRequest, NextResponse } from "next/server";
import { isAdministrator, requireAuth } from "@/lib/auth";
import { errorMessage } from "@tanwir/shared/errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  const { uid } = await params;
  try {
    return NextResponse.json({ success: true, authorized: await isAdministrator(uid) });
  } catch (error) {
    console.error(`Failed to check administrators/${uid}:`, error);
    return NextResponse.json({ success: false, message: errorMessage(error) }, { status: 500 });
  }
}
