import {
  blastBatchResultSchema,
  type BlastBatchResult,
  type BlastRecipient,
} from "@tanwir/shared/types/email";

export type { BlastRecipient };

export async function sendBlastBatch(params: {
  recipients: BlastRecipient[];
  subject: string;
  htmlContent: string;
}): Promise<BlastBatchResult> {
  const baseUrl = process.env.EMAIL_ORIGIN;
  const token = process.env.MAIL_API_TOKEN;

  if (!baseUrl || !token) {
    throw new Error("EMAIL_ORIGIN or MAIL_API_TOKEN is not set");
  }

  const endpoint = `${baseUrl.replace(/\/+$/, "").replace(/\/api$/, "")}/api/send-blast-email`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      recipients: params.recipients,
      subject: params.subject,
      htmlContent: params.htmlContent,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Mail API responded ${response.status}: ${text}`);
  }

  return blastBatchResultSchema.parse(await response.json());
}
