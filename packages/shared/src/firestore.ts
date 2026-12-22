import { z } from "zod";

export interface FirestoreTimestamp {
  toMillis(): number;
  toDate(): Date;
}

export type FirestoreValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | FirestoreTimestamp
  | FirestoreValue[]
  | { [key: string]: FirestoreValue };

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export const jsonValueSchema: z.ZodType<JsonValue> = z.json();

export const timestampSchema = z.custom<FirestoreTimestamp>(
  (value) =>
    typeof value === "object" &&
    value !== null &&
    "toMillis" in value &&
    typeof value.toMillis === "function" &&
    "toDate" in value &&
    typeof value.toDate === "function",
  "expected a Firestore timestamp"
);

export const wireTimestampSchema = z.object({ __ts: z.number() });
export type WireTimestamp = z.infer<typeof wireTimestampSchema>;

export const wireOpSchema = z.object({ __op: z.enum(["serverTimestamp", "delete"]) });
export type WireOp = z.infer<typeof wireOpSchema>;

export function isFirestoreTimestamp(value: FirestoreValue): value is FirestoreTimestamp {
  return timestampSchema.safeParse(value).success;
}

export function isWireTimestamp(value: JsonValue): value is WireTimestamp {
  return wireTimestampSchema.safeParse(value).success;
}

export function toWire(value: FirestoreValue): JsonValue {
  if (value === undefined) return null;
  if (value === null || typeof value !== "object") return value;
  if (isFirestoreTimestamp(value)) return { __ts: value.toMillis() };
  if (Array.isArray(value)) return value.map(toWire);
  const out: { [key: string]: JsonValue } = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) out[key] = toWire(entry);
  }
  return out;
}

export function reviveWire(value: JsonValue, fromMillis: (millis: number) => FirestoreTimestamp): FirestoreValue {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((entry) => reviveWire(entry, fromMillis));
  if (isWireTimestamp(value)) return fromMillis(value.__ts);
  const out: { [key: string]: FirestoreValue } = {};
  for (const [key, entry] of Object.entries(value)) out[key] = reviveWire(entry, fromMillis);
  return out;
}

export const apiErrorSchema = z.object({
  success: z.literal(false),
  message: z.string().optional(),
});

export function apiFailureMessage(body: JsonValue, status: number): string {
  const parsed = apiErrorSchema.safeParse(body);
  return parsed.success && parsed.data.message ? parsed.data.message : `Request failed (${status})`;
}
