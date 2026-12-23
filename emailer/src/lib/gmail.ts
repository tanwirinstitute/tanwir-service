import { google } from "googleapis";
import { z } from "zod";
import { jsonValueSchema, type JsonValue } from "@tanwir/shared/firestore";
import type { Thrown } from "@tanwir/shared/errors";

const gmailErrorBodySchema = z.object({
  error: z
    .object({
      message: z.string().optional(),
      errors: z.array(z.object({ reason: z.string().optional(), message: z.string().optional() })).optional(),
    })
    .optional(),
});

const gaxiosErrorSchema = z.object({
  code: z.union([z.number(), z.string()]).optional().catch(undefined),
  response: z
    .object({
      status: z.number().optional(),
      data: jsonValueSchema.optional().catch(undefined),
    })
    .optional()
    .catch(undefined),
  message: z.string().optional().catch(undefined),
});

function gmailErrorFrom(error: Thrown): GmailError {
  const parsed = gaxiosErrorSchema.safeParse(error);
  const details = parsed.success ? parsed.data : {};
  const status = details.response?.status ?? (typeof details.code === "number" ? details.code : 500);
  return new GmailError(status, details.response?.data ?? details.message ?? String(error));
}

interface GmailRecipient {
  email: string;
  name?: string;
}

interface SendGmailEmailParams {
  to: GmailRecipient[];
  subject: string;
  htmlContent: string;
  senderName?: string;
  senderEmail?: string;
}

export class GmailError extends Error {
  status: number;
  body: JsonValue;

  constructor(status: number, body: JsonValue) {
    super(`Gmail API responded ${status}`);
    this.name = "GmailError";
    this.status = status;
    this.body = body;
  }
}

export function describeGmailError(error: GmailError): string {
  const body = error.body;
  if (typeof body === "string" && body.trim()) {
    return `Gmail ${error.status}: ${body.trim()}`;
  }

  const parsed = gmailErrorBodySchema.safeParse(body);
  const inner = parsed.success ? parsed.data.error : undefined;
  const reason = inner?.errors?.find((e) => e.reason)?.reason;
  const message = inner?.message || inner?.errors?.find((e) => e.message)?.message;

  if (reason && message) return `Gmail ${error.status} (${reason}): ${message}`;
  if (message) return `Gmail ${error.status}: ${message}`;
  if (reason) return `Gmail ${error.status} (${reason})`;
  return `Gmail API responded ${error.status}`;
}

export function gmailErrorReason(error: GmailError): string {
  const parsed = gmailErrorBodySchema.safeParse(error.body);
  const reason = parsed.success ? parsed.data.error?.errors?.find((e) => e.reason)?.reason : undefined;
  return reason || `http_${error.status}`;
}

function formatAddress(recipient: GmailRecipient): string {
  return recipient.name ? `"${recipient.name}" <${recipient.email}>` : recipient.email;
}

function buildRawMessage(params: SendGmailEmailParams, from: string): string {
  const to = params.to.map(formatAddress).join(", ");

  const message = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${params.subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=utf-8",
    "",
    params.htmlContent,
  ].join("\r\n");

  return Buffer.from(message).toString("base64url");
}

let cachedClient: { key: string; gmail: ReturnType<typeof google.gmail> } | null = null;

function gmailClient(clientId: string, clientSecret: string, refreshToken: string): ReturnType<typeof google.gmail> {
  const key = `${clientId}:${refreshToken}`;
  if (cachedClient?.key === key) return cachedClient.gmail;
  const auth = new google.auth.OAuth2(clientId, clientSecret);
  auth.setCredentials({ refresh_token: refreshToken });
  const gmail = google.gmail({ version: "v1", auth });
  cachedClient = { key, gmail };
  return gmail;
}

export async function sendGmailEmail(params: SendGmailEmailParams): Promise<{ id?: string | null }> {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, or GMAIL_REFRESH_TOKEN is not set");
  }

  const senderName = params.senderName || process.env.SENDER_NAME || "Tanwir Institute";
  const senderEmail = params.senderEmail || process.env.SENDER_EMAIL || "noreply@tanwirinstitute.org";
  const from = `"${senderName}" <${senderEmail}>`;

  const gmail = gmailClient(clientId, clientSecret, refreshToken);
  const raw = buildRawMessage(params, from);

  try {
    const response = await gmail.users.messages.send({
      userId: "me",
      requestBody: { raw },
    });
    return { id: response.data.id };
  } catch (error) {
    throw gmailErrorFrom(error);
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
