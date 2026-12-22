import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { scholarshipPatchSchema, type ScholarshipPatch } from "@tanwir/shared/types/scholarship";
import type { WireOp } from "@tanwir/shared/firestore";
import { errorMessage } from "@tanwir/shared/errors";
import { authenticateUser } from "@/lib/auth";
import { refreshRow } from "@/lib/adminData";
import { getDb } from "@/lib/firebase";
import { parseBody } from "@tanwir/shared/http";

type PatchValue = ScholarshipPatch[keyof ScholarshipPatch];
type FirestoreUpdateValue = string | number | null | Timestamp | FieldValue;

function toFirestoreValue(value: Exclude<PatchValue, undefined>): FirestoreUpdateValue {
  if (value === null || typeof value !== "object") return value;
  if ("__ts" in value) return Timestamp.fromMillis(value.__ts);
  return fieldValueFor(value);
}

function fieldValueFor(op: WireOp): FieldValue {
  return op.__op === "delete" ? FieldValue.delete() : FieldValue.serverTimestamp();
}

function toFirestoreUpdate(patch: ScholarshipPatch): { [field: string]: FirestoreUpdateValue } {
  const update: { [field: string]: FirestoreUpdateValue } = {};
  for (const [field, value] of Object.entries(patch)) {
    if (value !== undefined) update[field] = toFirestoreValue(value);
  }
  return update;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const caller = await authenticateUser(request);
  if (caller instanceof NextResponse) return caller;

  const { id } = await params;
  const body = await parseBody(request, scholarshipPatchSchema);
  if (!body.ok) return body.response;

  try {
    const ref = getDb().collection("scholarships").doc(id);
    await ref.update(toFirestoreUpdate(body.data));
    const row = await refreshRow("scholarships", await ref.get());
    return NextResponse.json({ success: true, row });
  } catch (error) {
    console.error(`Failed to update scholarship ${id}:`, error);
    return NextResponse.json({ success: false, message: errorMessage(error) }, { status: 500 });
  }
}
