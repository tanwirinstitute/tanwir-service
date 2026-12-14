import { NextRequest, NextResponse } from "next/server";
import { isAdministrator, requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/authorized/{uid}: whether a Firebase user may use the admin
 * dashboard (listed in administrators/). Admin's server asks this at login
 * and on every session check; service token only.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  const { uid } = await params;
  try {
    return NextResponse.json({ success: true, authorized: await isAdministrator(uid) });
  } catch (error) {
    console.error(`Failed to check administrators/${uid}:`, error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
