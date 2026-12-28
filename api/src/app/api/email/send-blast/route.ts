import { emailLayoutSchema } from "@tanwir/shared/types/email";
import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { z } from "zod";
import { blastRecipientSchema } from "@tanwir/shared/types/email";
import { parseBody } from "@tanwir/shared/http";
import { sendBlastBatch } from "@/server/mailApi";
import { wrapBrandedEmail } from "@/server/emailTemplate";
import { blastBatchCounter } from "@/lib/telemetry";
import { errorMessage } from "@tanwir/shared/errors";

const MAX_BATCH_SIZE = 25;

const sendBlastRequestSchema = z.object({
  subject: z.string({ error: "subject and bodyHtml are required" }).min(1, "subject and bodyHtml are required"),
  bodyHtml: z.string({ error: "subject and bodyHtml are required" }).min(1, "subject and bodyHtml are required"),
  layout: emailLayoutSchema,
  recipients: z
    .array(blastRecipientSchema, { error: "At least one recipient is required" })
    .min(1, "At least one recipient is required")
    .max(MAX_BATCH_SIZE, `At most ${MAX_BATCH_SIZE} recipients per batch`),
});

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const parsed = await parseBody(request, sendBlastRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const result = await sendBlastBatch({
      recipients: body.recipients,
      subject: body.subject,
      htmlContent: wrapBrandedEmail(body.bodyHtml, body.layout),
    });
    blastBatchCounter.add(1, { outcome: result.failed > 0 ? "partial" : "sent" });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Failed to send email batch:", error);
    blastBatchCounter.add(1, { outcome: "error" });
    return NextResponse.json(
      { success: false, message: "Failed to send email batch", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
