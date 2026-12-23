import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { errorMessage } from "@tanwir/shared/errors";
import { parseBody } from "@tanwir/shared/http";
import { createScheduledEmailRequestSchema, MAX_SCHEDULE_AHEAD_MS } from "@tanwir/shared/types/scheduledEmail";
import { createScheduledEmail, listScheduledEmails } from "@/server/scheduledEmails";

export const dynamic = "force-dynamic";

const PAST_GRACE_MS = 60_000;

export async function GET(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  try {
    const scheduled = await listScheduledEmails();
    return NextResponse.json({ success: true, scheduled });
  } catch (error) {
    console.error("Failed to load scheduled emails:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load scheduled emails", error: errorMessage(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const parsed = await parseBody(request, createScheduledEmailRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const sendAt = new Date(body.sendAt).getTime();
  const now = Date.now();
  if (sendAt < now - PAST_GRACE_MS) {
    return NextResponse.json({ success: false, message: "Pick a time in the future" }, { status: 400 });
  }
  if (sendAt > now + MAX_SCHEDULE_AHEAD_MS) {
    return NextResponse.json({ success: false, message: "Emails can be scheduled at most 180 days ahead" }, { status: 400 });
  }

  try {
    const scheduled = await createScheduledEmail(body, { uid: session.uid, email: session.email, name: session.name });
    return NextResponse.json({ success: true, scheduled });
  } catch (error) {
    console.error("Failed to schedule email:", error);
    return NextResponse.json(
      { success: false, message: "Failed to schedule email", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
