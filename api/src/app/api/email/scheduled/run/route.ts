import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorMessage } from "@tanwir/shared/errors";
import { runNextScheduledBatch } from "@/server/scheduledEmails";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await runNextScheduledBatch();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Scheduled email run failed:", error);
    return NextResponse.json(
      { success: false, message: "Scheduled email run failed", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
