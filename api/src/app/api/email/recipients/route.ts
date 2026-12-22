import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";
import { audienceSchema, type Audience } from "@tanwir/shared/types/email";
import { parseBody } from "@tanwir/shared/http";
import { resolveRecipients } from "@/server/recipients";

function hasFilter(audience: Audience): boolean {
  if (audience.type === "course") {
    return Boolean((audience.productNames && audience.productNames.length > 0) || audience.academicYear || audience.semester);
  }
  if (audience.type === "event") return audience.productId.length > 0;
  return true;
}

const recipientsRequestSchema = z.object({
  audience: audienceSchema.refine(hasFilter, "Invalid audience"),
});

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const parsed = await parseBody(request, recipientsRequestSchema, { invalidMessage: "Invalid audience" });
  if (!parsed.ok) return parsed.response;
  const { audience } = parsed.data;

  try {
    const recipients = await resolveRecipients(audience);
    return NextResponse.json({ success: true, recipients });
  } catch (error) {
    console.error("Failed to resolve email recipients:", error);
    return NextResponse.json(
      { success: false, message: "Failed to resolve recipients", error: errorMessage(error) },
      { status: 500 }
    );
  }
}
