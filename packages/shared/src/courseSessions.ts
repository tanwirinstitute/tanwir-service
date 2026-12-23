import { normalizeCourseName, programForCourse } from "./coursePrograms";
import type { Semester } from "./types/student";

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
