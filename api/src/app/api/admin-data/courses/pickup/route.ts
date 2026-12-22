import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { pickupRequestSchema } from "@tanwir/shared/types/student";
import { errorMessage } from "@tanwir/shared/errors";
import { authenticate } from "@/lib/auth";
import { refreshRow } from "@/lib/adminData";
import { getDb } from "@/lib/firebase";
import { parseBody } from "@tanwir/shared/http";

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";

export async function POST(request: NextRequest) {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;

  const body = await parseBody(request, pickupRequestSchema, {
    invalidMessage: "studentId, courseId, semester and pickedUp are required",
  });
  if (!body.ok) return body.response;
  const { studentId, courseId, semester, pickedUp } = body.data;

  try {
    const ref = getDb().collection(STUDENTS_COLLECTION).doc(studentId).collection("courses").doc(courseId);
    await ref.update({
      [`materialsPickup.${semester}.pickedUp`]: pickedUp,
      [`materialsPickup.${semester}.pickedUpAt`]: pickedUp ? FieldValue.serverTimestamp() : null,
    });
    const row = await refreshRow("courses", await ref.get());
    return NextResponse.json({ success: true, row });
  } catch (error) {
    console.error(`Failed to update pickup for ${studentId}/${courseId}:`, error);
    return NextResponse.json({ success: false, message: errorMessage(error) }, { status: 500 });
  }
}
