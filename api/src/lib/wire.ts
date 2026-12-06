import { FieldValue, Timestamp } from "firebase-admin/firestore";

/**
 * JSON wire format between this service and the admin app. Firestore values
 * that JSON can't carry are tagged objects:
 *   { __ts: <epoch millis> }        a Timestamp (both directions)
 *   { __op: "serverTimestamp" }     FieldValue.serverTimestamp() (writes only)
 *   { __op: "delete" }              FieldValue.delete() (writes only)
 * The admin client revives __ts back into its own Timestamp class, so its
 * existing `instanceof Timestamp` checks keep working.
 */
export function toWire(value: unknown): unknown {
  if (value instanceof Timestamp) return { __ts: value.toMillis() };
  if (Array.isArray(value)) return value.map(toWire);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toWire(v)]));
  }
  return value;
}

export function fromWire(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(fromWire);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.__ts === "number") return Timestamp.fromMillis(obj.__ts);
    if (obj.__op === "serverTimestamp") return FieldValue.serverTimestamp();
    if (obj.__op === "delete") return FieldValue.delete();
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fromWire(v)]));
  }
  return value;
}
