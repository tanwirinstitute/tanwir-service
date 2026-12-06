import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { DATASETS, isDataset, reloadDatasets } from "@/lib/adminData";

/**
 * POST /api/admin-data/reload {"datasets": ["courses", "students"]}: reloads
 * those datasets from Firestore and notifies open admin tabs. Called by
 * admin's course/contact syncs after they write. Omit `datasets` to reload all.
 */
export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const body = (await request.json().catch(() => ({}))) as { datasets?: unknown };
  const requested = Array.isArray(body.datasets) ? body.datasets : [...DATASETS];
  const datasets = requested.filter((d): d is (typeof DATASETS)[number] => typeof d === "string" && isDataset(d));
  if (datasets.length === 0) {
    return NextResponse.json({ success: false, message: "no known datasets given" }, { status: 400 });
  }
  try {
    await reloadDatasets(datasets);
    return NextResponse.json({ success: true, reloaded: datasets });
  } catch (error) {
    console.error("Failed to reload admin data:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
