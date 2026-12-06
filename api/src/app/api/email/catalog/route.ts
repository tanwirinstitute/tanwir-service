import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";
import { getCourseCatalog, getEventCatalog, getSectionCatalog } from "@/server/recipients";

export const dynamic = "force-dynamic";

/** GET /api/email/catalog: the Email Console's course, term and event pickers. */
export async function GET(request: NextRequest) {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;
  try {
    const [courses, sections, events] = await Promise.all([getCourseCatalog(), getSectionCatalog(), getEventCatalog()]);
    return NextResponse.json({ success: true, courses, sections, events });
  } catch (error) {
    console.error("Failed to load email catalog:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
