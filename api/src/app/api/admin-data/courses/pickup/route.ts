import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticate } from "@/lib/auth";
import { refreshRow } from "@/lib/adminData";
import { getDb } from "@/lib/firebase";

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";
const SEMESTERS = new Set(["Fall", "Spring", "Summer", "Full Year"]);

interface PickupRequest {
  studentId?: unknown;
  courseId?: unknown;
  semester?: unknown;
  pickedUp?: unknown;
}

/**
 * POST /api/admin-data/courses/pickup: sets one session's materials pickup
 * (materialsPickup.<semester> on the course doc), then patches the cached
 * courses dataset and notifies open admin tabs. Returns the updated row.
 */
export async function POST(request: NextRequest) {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;

  const body = (await request.json().catch(() => ({}))) as PickupRequest;
  const { studentId, courseId, semester, pickedUp } = body;
  if (
    typeof studentId !== "string" || !studentId || studentId.includes("/") ||
    typeof courseId !== "string" || !courseId || courseId.includes("/") ||
    typeof semester !== "string" || !SEMESTERS.has(semester) ||
    typeof pickedUp !== "boolean"
  ) {
    return NextResponse.json({ success: false, message: "studentId, courseId, semester and pickedUp are required" }, { status: 400 });
  }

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
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
