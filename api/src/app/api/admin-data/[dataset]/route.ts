import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";
import { getDataset, isDataset } from "@/lib/adminData";

/** GET /api/admin-data/{dataset}: the cached rows (see lib/adminData.ts). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ dataset: string }> }) {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;

  const { dataset } = await params;
  if (!isDataset(dataset)) {
    return NextResponse.json({ success: false, message: `unknown dataset "${dataset}"` }, { status: 404 });
  }
  try {
    return NextResponse.json({ success: true, ...(await getDataset(dataset)) });
  } catch (error) {
    console.error(`Failed to load ${dataset}:`, error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
