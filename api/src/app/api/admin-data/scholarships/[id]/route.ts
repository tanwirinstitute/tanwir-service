import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { refreshRow } from "@/lib/adminData";
import { getDb } from "@/lib/firebase";
import { fromWire } from "@/lib/wire";

/** Field names the scholarship editor writes: plain top-level names only, no paths. */
const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

/**
 * PATCH /api/admin-data/scholarships/{id}: applies the changed fields (wire
 * format, see lib/wire.ts) to one scholarship, then patches the cached
 * scholarships dataset and notifies open admin tabs.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const caller = await authenticateUser(request);
  if (caller instanceof NextResponse) return caller;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length === 0) {
    return NextResponse.json({ success: false, message: "body must be an object of changed fields" }, { status: 400 });
  }
  const badKey = Object.keys(body).find((key) => !FIELD_NAME.test(key));
  if (badKey) {
    return NextResponse.json({ success: false, message: `invalid field name "${badKey}"` }, { status: 400 });
  }

  try {
    const ref = getDb().collection("scholarships").doc(id);
    await ref.update(fromWire(body) as Record<string, unknown>);
    const row = await refreshRow("scholarships", await ref.get());
    return NextResponse.json({ success: true, row });
  } catch (error) {
    console.error(`Failed to update scholarship ${id}:`, error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
