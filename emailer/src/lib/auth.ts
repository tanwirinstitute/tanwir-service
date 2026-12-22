import { NextRequest } from "next/server";
import { requireBearerToken } from "@tanwir/shared/auth";

export function requireAuth(request: NextRequest) {
  return requireBearerToken(request, process.env.MAIL_API_TOKEN);
}
