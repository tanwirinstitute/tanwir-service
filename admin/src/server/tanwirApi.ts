import { z } from "zod";
import { apiErrorSchema, jsonValueSchema } from "@tanwir/shared/firestore";
import { successSchema } from "@tanwir/shared/http";

const authorizedResponseSchema = z.object({ authorized: z.boolean() });

const API_URL = (process.env.TANWIR_API_URL || "https://api.tanwir.institute").replace(/\/$/, "");

export class TanwirApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export async function callTanwirApi<S extends z.ZodType>(path: string, schema: S): Promise<z.output<S>> {
  const token = process.env.SYNC_API_TOKEN;
  if (!token) throw new Error("SYNC_API_TOKEN is not set");
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const body = jsonValueSchema.nullable().catch(null).parse(await response.json().catch(() => null));
  if (!response.ok || !successSchema.safeParse(body).success) {
    const parsed = apiErrorSchema.safeParse(body);
    throw new TanwirApiError(parsed.data?.message ?? `Tanwir API responded ${response.status}`, response.status);
  }
  return schema.parse(body);
}

export async function isAuthorizedAdmin(uid: string): Promise<boolean> {
  const { authorized } = await callTanwirApi(`/api/auth/authorized/${encodeURIComponent(uid)}`, authorizedResponseSchema);
  return authorized;
}
