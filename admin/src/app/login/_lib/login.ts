import { z } from "zod";
import { errorMessage, type Thrown } from "@tanwir/shared/errors";

export function safeNext(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/";
}

export const sessionErrorSchema = z.object({ error: z.string().optional() }).catch({});

export function sessionErrorMessage({ error }: z.output<typeof sessionErrorSchema>): string {
  return error === "not_authorized"
    ? "That account isn't authorized for the admin dashboard."
    : "Sign-in failed. Please try again.";
}

const authErrorSchema = z.object({ code: z.string() });

const SILENT_AUTH_CODES = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

export function authErrorMessage(error: Thrown): string | null {
  const code = authErrorSchema.safeParse(error).data?.code;
  if (code && SILENT_AUTH_CODES.has(code)) return null;
  if (code === "auth/popup-blocked") {
    return "Your browser blocked the sign-in window. Allow popups for this site and try again.";
  }
  return errorMessage(error);
}
