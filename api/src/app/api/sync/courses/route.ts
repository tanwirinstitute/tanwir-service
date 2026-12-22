import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { runCourseSync } from "@/server/courseSync";
import { reloadDatasets, type Dataset } from "@/lib/adminData";
import { syncCoursesWritten, syncRunCounter } from "@/lib/telemetry";
import { errorMessage, type Thrown } from "@tanwir/shared/errors";
import { z } from "zod";
import { parseBody } from "@tanwir/shared/http";

const syncRequestSchema = z.object({ since: z.string().optional() }).catch({});

async function parseSince(request: NextRequest): Promise<string | undefined> {
  const body = await parseBody(request, syncRequestSchema, { emptyBody: {} });
  return body.ok ? body.data.since : undefined;
}

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const since = await parseSince(request);

  try {
    const summary = await runCourseSync(since ? { since } : undefined);
    syncRunCounter.add(1, { outcome: summary.errors > 0 ? "partial" : "success" });
    syncCoursesWritten.record(summary.coursesSynced);
    const changed: Dataset[] = [
      ...(summary.coursesSynced > 0 ? (["students", "courses"] as const) : []),
      ...(summary.eventRegistrationsSynced > 0 ? (["eventRegistrations"] as const) : []),
    ];
    if (changed.length > 0) await reloadDatasets(changed).catch((e: Thrown) => console.error("Admin data reload failed:", e));
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error("Squarespace course sync failed:", error);
    syncRunCounter.add(1, { outcome: "error" });
    return NextResponse.json(
      { success: false, message: "Sync failed", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
