import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { emailTemplateSchema } from "@tanwir/shared/types/email";
import { parseBody } from "@tanwir/shared/http";
import { authenticateUser } from "@/lib/auth";
import { getDb } from "@/lib/firebase";

export const dynamic = "force-dynamic";

function templates() {
  return getDb().collection("emailTemplates");
}

export async function GET(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const snapshot = await templates().orderBy("name").get();
  return NextResponse.json({
    success: true,
    templates: snapshot.docs.map((doc) => emailTemplateSchema.parse(doc.data())),
  });
}

export async function POST(request: NextRequest) {
  const session = await authenticateUser(request);
  if (session instanceof NextResponse) return session;

  const parsed = await parseBody(request, emailTemplateSchema.extend({ overwrite: z.boolean() }));
  if (!parsed.ok) return parsed.response;
  const { overwrite, ...template } = parsed.data;
  const id = Buffer.from(template.name.toLowerCase()).toString("base64url");
  const ref = templates().doc(id);
  const saved = await getDb().runTransaction(async (transaction) => {
    const current = await transaction.get(ref);
    if (current.exists && !overwrite) return false;
    transaction.set(ref, template);
    return true;
  });
  if (!saved) {
    return NextResponse.json({ success: false, message: "Template already exists. Refresh and try again." }, { status: 409 });
  }
  return NextResponse.json({ success: true });
}
