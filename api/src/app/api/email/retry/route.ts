import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { z } from "zod";
import { parseBody } from "@tanwir/shared/http";
import { sendBlastBatch } from "@/server/mailApi";
import { GMAIL_SENDS_PER_MINUTE, isRateLimitedResult } from "@tanwir/shared/emailRateLimit";
import { wrapBrandedEmail } from "@/server/emailTemplate";
import { getEmailSend, recordEmailSend, type HistoryRecipient } from "@/server/emailHistory";
import { errorMessage } from "@tanwir/shared/errors";

export const dynamic = "force-dynamic";

const MAX_BATCH_SIZE = 25;
const RETRY_DEFERRED = "Not sent yet: over Gmail's per-minute limit. Retry this send again in a minute.";

const retryRequestSchema = z.object({
  sendId: z.string({ error: "sendId is required" }).min(1, "sendId is required"),
});

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const parsed = await parseBody(request, retryRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const original = await getEmailSend(body.sendId);
  if (!original) {
    return NextResponse.json({ success: false, message: "That send was not found" }, { status: 404 });
  }

  const failed = original.recipients.filter((r) => r.status === "failed");
  if (failed.length === 0) {
    return NextResponse.json(
      { success: false, message: "This send has no failed recipients to retry" },
      { status: 400 }
    );
  }

  const htmlContent = wrapBrandedEmail(original.bodyHtml, original.layout);
  const attempted: HistoryRecipient[] = [];
  const toSend = failed.slice(0, GMAIL_SENDS_PER_MINUTE);
  const deferred: HistoryRecipient[] = failed
    .slice(GMAIL_SENDS_PER_MINUTE)
    .map((r) => ({ email: r.email, name: r.name, status: "failed", error: RETRY_DEFERRED }));
  let rateLimited = false;

  try {
    for (const batch of chunk(toSend, MAX_BATCH_SIZE)) {
      if (rateLimited) {
        deferred.push(...batch.map((r): HistoryRecipient => ({ email: r.email, name: r.name, status: "failed", error: RETRY_DEFERRED })));
        continue;
      }
      const nameByEmail = new Map(batch.map((r) => [r.email, r.name]));
      const result = await sendBlastBatch({
        recipients: batch.map((r) => ({ email: r.email, name: r.name ?? undefined })),
        subject: original.subject,
        htmlContent,
      });
      rateLimited = result.results.some(isRateLimitedResult);
      for (const r of result.results) {
        attempted.push({
          email: r.email,
          name: nameByEmail.get(r.email) ?? null,
          status: r.success ? "sent" : "failed",
          ...(r.success ? {} : { error: r.error || "send failed" }),
        });
      }
    }
  } catch (error) {
    console.error("Retry send failed:", error);
    return NextResponse.json(
      { success: false, message: "Retry send failed", error: errorMessage(error) },
      { status: 502 }
    );
  }

  const sent = attempted.filter((r) => r.status === "sent").length;
  const stillFailed = attempted.length - sent + deferred.length;

  const newSendId = await recordEmailSend({
    createdBy: { uid: session.uid, email: session.email, name: session.name },
    subject: original.subject,
    bodyHtml: original.bodyHtml,
    layout: original.layout,
    audienceLabel: `${original.audienceLabel} — retry of failed`,
    recipients: [...attempted, ...deferred],
    retryOf: original.id,
  });

  return NextResponse.json({ success: true, sendId: newSendId, sent, failed: stillFailed, attempted: attempted.length });
}
