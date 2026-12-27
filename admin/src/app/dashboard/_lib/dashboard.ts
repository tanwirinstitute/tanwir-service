import { ACTIVE_REGISTRATION_ACADEMIC_YEAR, isAcademicYearAtOrAfter } from "@tanwir/shared/academicTerm";
import { courseGroupName } from "@tanwir/shared/coursePrograms";
import { courseGender, courseLabelParts, type CourseLabelParts } from "@tanwir/shared/courseDisplay";
import type { DatasetRow } from "@/lib/adminDataClient";
import { groupBy, matchesQuery, uniqueSorted } from "@/lib/collections";
import { courseSessionEntries, semesterRank, type CourseSessionEntry } from "@/lib/courseSessions";
import type { AttendanceStudent } from "./exportAttendance";

export type CourseRow = DatasetRow<"courses">;
export type StudentRow = DatasetRow<"students">;
export type SessionEntry = CourseSessionEntry<CourseRow>;
export type StudentView = StudentRow & { matchingSessions: SessionEntry[] };

export const STATUS_VALUES = ["all", "needs-pickup", "picked-up"] as const;
export type StatusFilter = (typeof STATUS_VALUES)[number];

export type YearFilter = string;

export type DashboardFilters = {
  query: string;
  year: YearFilter;
  status: StatusFilter;
  springOnly: boolean;
  gender: string;
  course: string;
};

export type FilterOptions = { years: string[]; genders: string[]; courseNames: string[] };

export type RegistrationStats = { total: number; needsPickup: number; pickedUp: number };

export function normalizeCourses(rows: readonly CourseRow[]): CourseRow[] {
  return rows.map((course) => ({ ...course, gender: courseGender(course) }));
}

export function coursesByStudent(courses: readonly CourseRow[]): Map<string, CourseRow[]> {
  return groupBy(courses, (course) => course.studentId || null);
}

export function filterOptions(courses: readonly CourseRow[]): FilterOptions {
  return {
    years: uniqueSorted(
      courses.map((course) => course.academicYear),
      (a, b) => b.localeCompare(a)
    ),
    genders: uniqueSorted(courses.map((course) => course.gender)),
    courseNames: uniqueSorted(courses.map((course) => courseGroupName(course.productName))),
  };
}

function courseMatchesYear(course: CourseRow, year: YearFilter): boolean {
  if (year === "all") return true;
  if (year === "upcoming") return isAcademicYearAtOrAfter(course.academicYear, ACTIVE_REGISTRATION_ACADEMIC_YEAR);
  return course.academicYear === year;
}

function matchesOption(value: string | null, filter: string): boolean {
  return filter === "all" || value === filter;
}

function sessionMatchesStatus(entry: SessionEntry, status: StatusFilter): boolean {
  if (status === "all") return true;
  return status === "picked-up" ? entry.pickedUp : !entry.pickedUp;
}

function compareSessions(a: SessionEntry, b: SessionEntry): number {
  const byPurchase = a.course.purchasedOn < b.course.purchasedOn ? 1 : a.course.purchasedOn > b.course.purchasedOn ? -1 : 0;
  return byPurchase || semesterRank(a.semester) - semesterRank(b.semester);
}

function sessionsOf(courses: readonly CourseRow[]): SessionEntry[] {
  return courses.flatMap((course) => courseSessionEntries(course));
}

export function matchingSessions(courses: readonly CourseRow[], filters: DashboardFilters): SessionEntry[] {
  const inYear = courses.filter((course) => courseMatchesYear(course, filters.year));
  if (filters.springOnly && sessionsOf(inYear).some((entry) => entry.semester === "Fall" || entry.semester === "Full Year")) {
    return [];
  }
  const selected = inYear.filter(
    (course) => matchesOption(course.gender, filters.gender) && matchesOption(courseGroupName(course.productName), filters.course)
  );
  return sessionsOf(selected)
    .filter((entry) => sessionMatchesStatus(entry, filters.status) && (!filters.springOnly || entry.semester === "Spring"))
    .sort(compareSessions);
}

function studentMatchesQuery(student: StudentRow, query: string): boolean {
  return matchesQuery(query, student.email, student.firstName, student.lastName, student.phone);
}

export function filterStudents(
  students: readonly StudentRow[],
  courses: ReadonlyMap<string, CourseRow[]>,
  filters: DashboardFilters
): StudentView[] {
  return students
    .map((student) => ({ ...student, matchingSessions: matchingSessions(courses.get(student.id) ?? [], filters) }))
    .filter((student) => student.matchingSessions.length > 0 && studentMatchesQuery(student, filters.query))
    .sort((a, b) => a.email.localeCompare(b.email));
}

export function registrationStats(rows: readonly StudentView[]): RegistrationStats {
  const sessions = rows.flatMap((student) => student.matchingSessions);
  const pickedUp = sessions.filter((entry) => entry.pickedUp).length;
  return { total: sessions.length, needsPickup: sessions.length - pickedUp, pickedUp };
}

export function filtersActive(filters: DashboardFilters): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.status !== "all" ||
    filters.springOnly ||
    filters.gender !== "all" ||
    filters.course !== "all"
  );
}

export function studentSummary(student: StudentView): { needsPickup: boolean; gender: string | null; studentType: string | null } {
  const sessions = student.matchingSessions;
  return {
    needsPickup: sessions.some((entry) => !entry.pickedUp),
    gender: sessions.find((entry) => entry.course.gender)?.course.gender ?? null,
    studentType: sessions.find((entry) => entry.course.studentType)?.course.studentType ?? null,
  };
}

export function pickupKey(studentId: string, entry: SessionEntry): string {
  return `${studentId}/${entry.course.id}/${entry.semester}`;
}

const JOURNEY_SECTION = "Post-Grad";

export function courseColumns(course: CourseRow): CourseLabelParts {
  const parts = courseLabelParts(course.productName, course.variantOptions);
  return parts.course === "The Journey" ? { ...parts, section: JOURNEY_SECTION } : parts;
}

const LABELED_VARIANT_OPTIONS = new Set(["Plan", "Section", "Year", "Gender"]);

export function courseDetail(course: CourseRow): string {
  return Object.entries(course.variantOptions)
    .filter(([key]) => !LABELED_VARIANT_OPTIONS.has(key))
    .map(([key, value]) => `${key}: ${value}`)
    .join(" · ");
}

export function toAttendanceStudents(rows: readonly StudentView[]): AttendanceStudent[] {
  return rows.map((student) => ({
    firstName: student.firstName,
    lastName: student.lastName,
    email: student.email,
    phone: student.phone,
    matchingSessions: student.matchingSessions.map(({ course, semester }) => ({
      productName: course.productName,
      variantOptions: course.variantOptions,
      semester,
      academicYear: course.academicYear,
      gender: course.gender,
      studentType: course.studentType,
      formResponses: course.formResponses,
    })),
  }));
}

export function attendanceFilename(now: Date): string {
  return `tanwir-attendance-${now.toISOString().slice(0, 10)}.xlsx`;
}
