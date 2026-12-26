"use client";

import { z } from "zod";
import { getClientAuth } from "@/lib/firebaseClient";
import { apiFailureMessage, jsonValueSchema } from "@tanwir/shared/firestore";
import { successSchema } from "@tanwir/shared/http";

const API_URL = (process.env.NEXT_PUBLIC_TANWIR_API_URL || "https://api.tanwir.institute").replace(/\/$/, "");

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const auth = getClientAuth();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  if (init.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  return fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
}

export const emptyResponseSchema = z.object({});

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export async function apiRequest<S extends z.ZodType>(path: string, schema: S, init: RequestInit = {}): Promise<z.output<S>> {
  const response = await apiFetch(path, init);
  const body = jsonValueSchema.nullable().catch(null).parse(await response.json().catch(() => null));
  if (!response.ok || !successSchema.safeParse(body).success) {
    throw new ApiRequestError(apiFailureMessage(body, response.status), response.status);
  }
  return schema.parse(body);
}
