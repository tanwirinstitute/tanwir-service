import { NextRequest, NextResponse } from "next/server";
import { proxyToTanwirApi } from "@/server/dataProxy";

/** PATCH /api/data/scholarships/{id}: saves changed scholarship fields via the api service. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
  return proxyToTanwirApi(`/api/admin-data/scholarships/${encodeURIComponent(id)}`, { method: "PATCH", body });
}
