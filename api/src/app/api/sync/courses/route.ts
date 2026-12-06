import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { runCourseSync } from "@/server/courseSync";
import { reloadDatasets, type Dataset } from "@/lib/adminData";
import { syncCoursesWritten, syncRunCounter } from "@/lib/telemetry";

async function parseSince(request: NextRequest): Promise<string | undefined> {
  try {
    const body = await request.json();
    return typeof body?.since === "string" ? body.since : undefined;
  } catch {
    return undefined;
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const since = await parseSince(request);

  try {
    const summary = await runCourseSync(since ? { since } : undefined);
    syncRunCounter.add(1, { outcome: summary.errors > 0 ? "partial" : "success" });
    syncCoursesWritten.record(summary.coursesSynced);
    // Refresh the api's cached admin data (and every open admin tab) only
    // for what this run actually wrote.
    const changed: Dataset[] = [
      ...(summary.coursesSynced > 0 ? (["students", "courses"] as const) : []),
      ...(summary.eventRegistrationsSynced > 0 ? (["eventRegistrations"] as const) : []),
    ];
    // A failed reload only leaves the cache stale until the next one; it
    // shouldn't fail a sync that already wrote successfully.
    if (changed.length > 0) await reloadDatasets(changed).catch((e) => console.error("Admin data reload failed:", e));
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error("Squarespace course sync failed:", error);
    syncRunCounter.add(1, { outcome: "error" });
    return NextResponse.json(
      { success: false, message: "Sync failed", error: (error as Error).message },
      { status: 500 }
    );
  }
}
