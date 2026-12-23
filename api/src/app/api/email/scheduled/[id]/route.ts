import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { errorMessage } from "@tanwir/shared/errors";
import { cancelScheduledEmail, ScheduledEmailError } from "@/server/scheduledEmails";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  if (!id || id.includes("/")) {
    return NextResponse.json({ success: false, message: "Invalid scheduled email id" }, { status: 400 });
  }

  try {
    await cancelScheduledEmail(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ScheduledEmailError) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    console.error(`Failed to cancel scheduled email ${id}:`, error);
    return NextResponse.json(
      { success: false, message: "Failed to cancel scheduled email", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
