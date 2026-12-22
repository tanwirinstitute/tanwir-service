import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonValueSchema, type JsonValue } from "./firestore";

export type ParsedBody<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ success: false, message }, { status: 400 });
}

async function readJson(request: NextRequest): Promise<JsonValue | undefined> {
  const text = await request.text();
  if (!text.trim()) return undefined;
  try {
    return jsonValueSchema.parse(JSON.parse(text));
  } catch {
    return undefined;
  }
}

export async function parseBody<S extends z.ZodType>(
  request: NextRequest,
  schema: S,
  options: { invalidMessage?: string; emptyBody?: JsonValue } = {}
): Promise<ParsedBody<z.output<S>>> {
  const raw = (await readJson(request)) ?? options.emptyBody;
  if (raw === undefined) return { ok: false, response: badRequest(options.invalidMessage ?? "Invalid JSON body") };
  const result = schema.safeParse(raw);
  if (!result.success) {
    return { ok: false, response: badRequest(options.invalidMessage ?? result.error.issues[0]?.message ?? "Invalid request body") };
  }
  return { ok: true, data: result.data };
}

export const successSchema = z.object({ success: z.literal(true) });
