import { NextRequest, NextResponse } from "next/server";
import { proxyToTanwirApi } from "@/server/dataProxy";

/** POST /api/data/courses/pickup: toggles one session's materials pickup via the api service. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
  return proxyToTanwirApi("/api/admin-data/courses/pickup", { method: "POST", body });
}
