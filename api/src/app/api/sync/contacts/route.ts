import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { runContactSync } from "@/server/contactSync";
import { reloadDatasets } from "@/lib/adminData";
import { contactSyncRunCounter, contactSyncContactsWritten } from "@/lib/telemetry";
import { errorMessage, type Thrown } from "@tanwir/shared/errors";

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const summary = await runContactSync();
    contactSyncRunCounter.add(1, { outcome: summary.errors > 0 ? "partial" : "success" });
    contactSyncContactsWritten.record(summary.contactsWritten);
    if (summary.contactsWritten > 0) {
      await reloadDatasets(["contacts"]).catch((e: Thrown) => console.error("Admin data reload failed:", e));
    }
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error("Contact sync failed:", error);
    contactSyncRunCounter.add(1, { outcome: "error" });
    return NextResponse.json(
      { success: false, message: "Sync failed", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
