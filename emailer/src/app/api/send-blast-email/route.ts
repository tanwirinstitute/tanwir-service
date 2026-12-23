import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { sendGmailEmail, isValidEmail, GmailError, describeGmailError, gmailErrorReason } from "@/lib/gmail";
import { gmailSendCounter, gmailSendDuration } from "@/lib/telemetry";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";
import { parseBody } from "@tanwir/shared/http";
import { blastRecipientSchema, type BlastRecipient, type BlastRecipientResult } from "@tanwir/shared/types/email";
import { isRateLimitedResult } from "@tanwir/shared/emailRateLimit";

const MAX_BATCH_SIZE = 25;

const missingFields = "Missing required fields: subject and htmlContent are required";

const blastEmailRequestSchema = z.object({
  recipients: z
    .array(blastRecipientSchema, { error: "At least one recipient is required" })
    .min(1, "At least one recipient is required")
    .max(MAX_BATCH_SIZE, `At most ${MAX_BATCH_SIZE} recipients per request; split larger audiences into multiple calls`),
  subject: z.string({ error: missingFields }).min(1, missingFields),
  htmlContent: z.string({ error: missingFields }).min(1, missingFields),
  senderName: z.string().optional(),
  senderEmail: z.string().optional(),
});

const CONCURRENCY = 3;
const RATE_LIMIT_SKIPPED = "Not sent: Gmail's per-minute sending limit was reached";

function personalize(template: string, recipient: BlastRecipient): string {
  const name = recipient.name?.trim() || "Student";
  return template.replaceAll("{{name}}", name);
}

async function sendToRecipient(
  recipient: BlastRecipient,
  subject: string,
  htmlContent: string,
  senderName?: string,
  senderEmail?: string
): Promise<BlastRecipientResult> {
  const startedAt = performance.now();
  try {
    await sendGmailEmail({
      to: [{ email: recipient.email, name: recipient.name || recipient.email }],
      subject: personalize(subject, recipient),
      htmlContent: personalize(htmlContent, recipient),
      senderName,
      senderEmail,
    });
    gmailSendCounter.add(1, { outcome: "sent" });
    gmailSendDuration.record(performance.now() - startedAt, { outcome: "sent" });
    return { email: recipient.email, success: true };
  } catch (error) {
    const isGmail = error instanceof GmailError;
    const message = isGmail ? describeGmailError(error) : errorMessage(error);
    const reason = isGmail ? gmailErrorReason(error) : "exception";
    gmailSendCounter.add(1, { outcome: "failed", reason });
    gmailSendDuration.record(performance.now() - startedAt, { outcome: "failed", reason });
    return { email: recipient.email, success: false, error: message, reason };
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const body = await parseBody(request, blastEmailRequestSchema);
  if (!body.ok) return body.response;
  const { recipients, subject, htmlContent, senderName, senderEmail } = body.data;

  const invalidEmails = recipients.filter((recipient) => !isValidEmail(recipient.email));
  if (invalidEmails.length > 0) {
    return NextResponse.json(
      { success: false, message: "Invalid email format found in recipients", invalidEmails: invalidEmails.map((r) => r.email) },
      { status: 400 }
    );
  }

  const results: BlastRecipientResult[] = [];
  let rateLimited = false;
  for (let i = 0; i < recipients.length; i += CONCURRENCY) {
    const wave = recipients.slice(i, i + CONCURRENCY);
    if (rateLimited) {
      results.push(...wave.map((r) => ({ email: r.email, success: false, error: RATE_LIMIT_SKIPPED, reason: "rateLimitExceeded" })));
      continue;
    }
    const waveResults = await Promise.all(wave.map((r) => sendToRecipient(r, subject, htmlContent, senderName, senderEmail)));
    results.push(...waveResults);
    rateLimited = waveResults.some(isRateLimitedResult);
  }

  const sent = results.filter((r) => r.success).length;
  const failed = results.length - sent;

  return NextResponse.json({ success: true, sent, failed, results });
}
