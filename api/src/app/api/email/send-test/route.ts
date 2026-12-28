import { emailLayoutSchema } from "@tanwir/shared/types/email";
import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { z } from "zod";
import { parseBody } from "@tanwir/shared/http";
import { sendBlastBatch } from "@/server/mailApi";
import { wrapBrandedEmail } from "@/server/emailTemplate";
import { errorMessage } from "@tanwir/shared/errors";

const sendTestRequestSchema = z.object({
  subject: z.string({ error: "subject and bodyHtml are required" }).min(1, "subject and bodyHtml are required"),
  bodyHtml: z.string({ error: "subject and bodyHtml are required" }).min(1, "subject and bodyHtml are required"),
  layout: emailLayoutSchema,
});

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;
  if (!session.email) {
    return NextResponse.json({ success: false, message: "Signed-in account has no email on record" }, { status: 400 });
  }

  const parsed = await parseBody(request, sendTestRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const result = await sendBlastBatch({
      recipients: [{ email: session.email, name: session.name ?? undefined }],
      subject: `[TEST] ${body.subject}`,
      htmlContent: wrapBrandedEmail(body.bodyHtml, body.layout),
    });
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("Failed to send test email:", error);
    return NextResponse.json(
      { success: false, message: "Failed to send test email", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
