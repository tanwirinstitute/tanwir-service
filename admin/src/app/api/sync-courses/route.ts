import { NextRequest, NextResponse } from "next/server";
import { hasValidSyncToken } from "@/server/syncAuth";
import { runCourseSync } from "@/server/courseSync";
import { reloadAdminData } from "@/server/tanwirApi";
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
  if (!hasValidSyncToken(request)) {
    return NextResponse.json({ success: false, message: "unauthorized" }, { status: 401 });
  }

  const since = await parseSince(request);

  try {
    const summary = await runCourseSync(since ? { since } : undefined);
    syncRunCounter.add(1, { outcome: summary.errors > 0 ? "partial" : "success" });
    syncCoursesWritten.record(summary.coursesSynced);
    // Refresh the api's cached admin data (and every open admin tab) only
    // for what this run actually wrote.
    const changed = [
      ...(summary.coursesSynced > 0 ? ["students", "courses"] : []),
      ...(summary.eventRegistrationsSynced > 0 ? ["eventRegistrations"] : []),
    ];
    if (changed.length > 0) await reloadAdminData(changed);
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
