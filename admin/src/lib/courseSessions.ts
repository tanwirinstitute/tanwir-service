import { normalizeCourseName, programForCourse } from "@tanwir/shared/coursePrograms";
import type { CourseRecord, Semester } from "@tanwir/shared/types/student";
import type { FirestoreTimestamp } from "@tanwir/shared/firestore";

const SPLIT_SESSION_PROGRAMS: ReadonlySet<string> = new Set(["Prophetic Guidance", "Taqwa for Teens", "Advanced Studies"]);

export interface CourseSession {
  semester: Semester;
  derived: boolean;
}

export function courseSessions(productName: string, semester: Semester): CourseSession[] {
  if (semester !== "Full Year") return [{ semester, derived: false }];

  const program = programForCourse(normalizeCourseName(productName));
  if (!program || !SPLIT_SESSION_PROGRAMS.has(program)) {
    return [{ semester: "Full Year", derived: false }];
  }

  return [
    { semester: "Fall", derived: true },
    { semester: "Spring", derived: true },
  ];
}

const SEMESTER_ORDER = ["Fall", "Spring", "Summer", "Full Year"];
export function semesterRank(semester: string): number {
  const i = SEMESTER_ORDER.indexOf(semester);
  return i === -1 ? SEMESTER_ORDER.length : i;
}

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
