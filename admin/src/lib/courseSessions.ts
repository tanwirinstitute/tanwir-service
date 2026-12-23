import { courseSessions } from "@tanwir/shared/courseSessions";
import type { CourseRecord, Semester } from "@tanwir/shared/types/student";
import type { FirestoreTimestamp } from "@tanwir/shared/firestore";

export { courseSessions, semesterRank, type CourseSession } from "@tanwir/shared/courseSessions";

export interface SessionPickupState {
  pickedUp: boolean;
  pickedUpAt: FirestoreTimestamp | null;
}

type PickupFields = Pick<CourseRecord, "materialsPickup" | "materialsPickedUp" | "materialsPickedUpAt">;

export function getSessionPickup(course: PickupFields, semester: Semester, isFirstSession: boolean): SessionPickupState {
  const fromMap = course.materialsPickup?.[semester];
  if (fromMap) return fromMap;
  if (isFirstSession && course.materialsPickedUp) {
    return { pickedUp: true, pickedUpAt: course.materialsPickedUpAt ?? null };
  }
  return { pickedUp: false, pickedUpAt: null };
}

export interface CourseSessionEntry<TCourse> {
  course: TCourse;
  semester: Semester;
  derived: boolean;
  pickedUp: boolean;
  pickedUpAt: FirestoreTimestamp | null;
}

export function courseSessionEntries<TCourse extends { productName: string; semester: Semester } & PickupFields>(
  course: TCourse
): CourseSessionEntry<TCourse>[] {
  return courseSessions(course.productName, course.semester).map((session, index) => ({
    course,
    semester: session.semester,
    derived: session.derived,
    ...getSessionPickup(course, session.semester, index === 0),
  }));
}
