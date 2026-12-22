import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { sendGmailEmail, isValidEmail, GmailError } from "@/lib/gmail";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";
import { parseBody } from "@tanwir/shared/http";
import { blastRecipientSchema } from "@tanwir/shared/types/email";

const missingFields = "Missing required fields: subject and htmlContent are required";

const customEmailRequestSchema = z.object({
  recipients: z
    .array(blastRecipientSchema, { error: "At least one recipient is required" })
    .min(1, "At least one recipient is required"),
  subject: z.string({ error: missingFields }).min(1, missingFields),
  htmlContent: z.string({ error: missingFields }).min(1, missingFields),
  senderName: z.string().optional(),
  senderEmail: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const body = await parseBody(request, customEmailRequestSchema);
  if (!body.ok) return body.response;
  const { recipients, subject, htmlContent, senderName, senderEmail } = body.data;

  const invalidEmails = recipients.filter((recipient) => !isValidEmail(recipient.email));
  if (invalidEmails.length > 0) {
    return NextResponse.json(
      { success: false, message: "Invalid email format found in recipients", invalidEmails: invalidEmails.map((r) => r.email) },
      { status: 400 }
    );
  }

  try {
    const sendResult = await sendGmailEmail({
      to: recipients.map((r) => ({ email: r.email, name: r.name || r.email })),
      subject,
      htmlContent,
      senderName,
      senderEmail,
    });

    return NextResponse.json({
      success: true,
      message: `Custom email sent successfully to ${recipients.length} recipient(s)`,
      recipientCount: recipients.length,
      messageId: sendResult.id,
    });
  } catch (error) {
    console.error("Error sending custom email:", error);
    if (error instanceof GmailError) {
      return NextResponse.json(
        { success: false, message: "Failed to send email via Gmail API", error: error.body },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to send email", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
