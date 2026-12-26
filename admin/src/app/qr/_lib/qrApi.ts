import { z } from "zod";
import { apiRequest, emptyResponseSchema } from "@/lib/tanwirApiClient";
import {
  qrLinkRecordSchema,
  type CreateQrLinkRequest,
  type QrLinkRecord,
  type UpdateQrLinkRequest,
} from "@tanwir/shared/types/qr";

const linksResponseSchema = z.object({ links: z.array(qrLinkRecordSchema) });
const linkResponseSchema = z.object({ link: qrLinkRecordSchema });

const linkPath = (slug: string) => `/api/qr-codes/${encodeURIComponent(slug)}`;

export async function listQrLinks(): Promise<QrLinkRecord[]> {
  return (await apiRequest("/api/qr-codes", linksResponseSchema)).links;
}

export async function createQrLink(request: CreateQrLinkRequest): Promise<QrLinkRecord> {
  const body = await apiRequest("/api/qr-codes", linkResponseSchema, { method: "POST", body: JSON.stringify(request) });
  return body.link;
}

export async function updateQrLink(slug: string, request: UpdateQrLinkRequest): Promise<QrLinkRecord> {
  const body = await apiRequest(linkPath(slug), linkResponseSchema, { method: "PATCH", body: JSON.stringify(request) });
  return body.link;
}

export async function deleteQrLink(slug: string): Promise<void> {
  await apiRequest(linkPath(slug), emptyResponseSchema, { method: "DELETE" });
}
