import { emailLayoutSchema } from "@tanwir/shared/types/email";
import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { z } from "zod";
import { historyRecipientSchema } from "@tanwir/shared/types/email";
import { parseBody } from "@tanwir/shared/http";
import { listEmailSends, recordEmailSend } from "@/server/emailHistory";
import { errorMessage } from "@tanwir/shared/errors";

export const dynamic = "force-dynamic";

const requiredText = z
  .string({ error: "subject, bodyHtml and audienceLabel are required" })
  .min(1, "subject, bodyHtml and audienceLabel are required");

const recordSendRequestSchema = z.object({
  subject: requiredText,
  bodyHtml: requiredText,
  layout: emailLayoutSchema,
  audienceLabel: requiredText,
  recipients: z.array(historyRecipientSchema, { error: "recipients is required" }).min(1, "recipients is required"),
});

export async function GET(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  try {
    const sends = await listEmailSends();
    return NextResponse.json({ success: true, sends });
  } catch (error) {
    console.error("Failed to load email history:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load email history", error: errorMessage(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const parsed = await parseBody(request, recordSendRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const sendId = await recordEmailSend({
      createdBy: { uid: session.uid, email: session.email, name: session.name },
      subject: body.subject,
      bodyHtml: body.bodyHtml,
      layout: body.layout,
      audienceLabel: body.audienceLabel,
      recipients: body.recipients,
    });
    return NextResponse.json({ success: true, sendId });
  } catch (error) {
    console.error("Failed to record email send:", error);
    return NextResponse.json(
      { success: false, message: "Failed to record email send", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
