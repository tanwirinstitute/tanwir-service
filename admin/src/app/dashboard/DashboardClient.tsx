"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Timestamp } from "firebase/firestore";
import { getClientAuth } from "@/lib/firebaseClient";
import { useAdminDataset, writeAdminData } from "@/lib/adminDataClient";
import SignOutButton from "../SignOutButton";
import { ACTIVE_REGISTRATION_ACADEMIC_YEAR, isAcademicYearAtOrAfter } from "@tanwir/shared/academicTerm";
import { courseGroupName } from "@tanwir/shared/coursePrograms";
import { courseGender, courseLabel } from "@tanwir/shared/courseDisplay";
import { courseSessionEntries, semesterRank, type CourseSessionEntry } from "@/lib/courseSessions";
import { enrolleeNames } from "@/lib/enrolleeNames";
import { buildAttendanceWorkbook, downloadBlob } from "./exportAttendance";
import type { CourseRecord, StudentRecord } from "@tanwir/shared/types/student";

type CourseWithId = CourseRecord & { id: string };
type StudentWithCourses = StudentRecord & { id: string; courses: CourseWithId[] };
/** One (course, session) pair — see @/lib/courseSessions. The atomic unit
 * for materials pickup, the status filter, and one course-detail row: a
 * Full Year split course (Prophetic Guidance / Taqwa for Teens / Advanced
 * Studies) is really two of these sharing one course doc. */
type SessionEntry = CourseSessionEntry<CourseWithId>;

type YearFilter = "upcoming" | "all" | string;
type StatusFilter = "all" | "needs-pickup" | "picked-up";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "needs-pickup", label: "Needs pickup" },
  { value: "picked-up", label: "Picked up" },
];

function formatTimestamp(value: unknown): string | null {
  if (value instanceof Timestamp) {
    return value.toDate().toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  return null;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// Shown in the course label (or the Gender column) already.
const LABELED_VARIANT_OPTIONS = new Set(["Plan", "Section", "Year", "Gender"]);

function courseDetail(course: CourseWithId): string {
  return Object.entries(course.variantOptions)
    .filter(([key]) => !LABELED_VARIANT_OPTIONS.has(key))
    .map(([key, value]) => `${key}: ${value}`)
    .join(" · ");
}

function courseMatchesYear(course: CourseWithId, yearFilter: YearFilter): boolean {
  if (yearFilter === "all") return true;
  if (yearFilter === "upcoming") return isAcademicYearAtOrAfter(course.academicYear, ACTIVE_REGISTRATION_ACADEMIC_YEAR);
  return course.academicYear === yearFilter;
}

// Pickup is tracked per session (see @/lib/courseSessions), not per course
// doc, so this filters session entries rather than raw courses — a Full
// Year course with Fall picked up but Spring not shows up under either
// filter, just on the session it actually matches.
function sessionMatchesStatus(entry: SessionEntry, statusFilter: StatusFilter): boolean {
  if (statusFilter === "all") return true;
  if (statusFilter === "needs-pickup") return !entry.pickedUp;
  return entry.pickedUp;
}

function courseMatchesGender(course: CourseWithId, genderFilter: string): boolean {
  return genderFilter === "all" || course.gender === genderFilter;
}

// Filters on the fully rolled-up group (same grouping as the Email
// Console's course picker): every term variant of a course and every
// year/level of a multi-year program — Prophetic Guidance, Associates
// Program, Taqwa for Teens, Advanced Studies — collapses into one option.
function courseMatchesCourseName(course: CourseWithId, courseFilter: string): boolean {
  return courseFilter === "all" || courseGroupName(course.productName) === courseFilter;
}

function initials(student: { firstName: string | null; lastName: string | null; email: string }): string {
  const first = student.firstName?.trim()?.[0];
  const last = student.lastName?.trim()?.[0];
  const combined = [first, last].filter(Boolean).join("");
  return (combined || student.email[0] || "?").toUpperCase();
}

/* --- Icons: hand-rolled inline SVGs (no icon-font/emoji, no extra dependency) --- */

type IconProps = { className?: string };

function IconSearch({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.2" y2="16.2" />
    </svg>
  );
}

function IconChevronRight({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 6 15 12 9 18" />
    </svg>
  );
}

function IconCheck({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="5 13 10 18 19 7" />
    </svg>
  );
}

function IconUsers({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3.5 19c0-3 2.5-5.25 5.5-5.25S14.5 16 14.5 19" />
      <circle cx="17.25" cy="9.5" r="2.4" />
      <path d="M15.6 14.3c2.1.5 3.9 2.2 3.9 4.7" />
    </svg>
  );
}

function IconBookOpen({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5c2-1 5-1 8 .5 3-1.5 6-1.5 8-.5v13c-2-1-5-1-8 .5-3-1.5-6-1.5-8-.5z" />
      <line x1="12" y1="6" x2="12" y2="19" />
    </svg>
  );
}

function IconPackage({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5" />
      <line x1="12" y1="12" x2="12" y2="21" />
    </svg>
  );
}

function IconCheckCircle({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="8 12.3 10.8 15.3 16 9" />
    </svg>
  );
}

function IconInbox({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12h4l2 3h4l2-3h4" />
      <path d="M5.5 5h13L21 12v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6z" />
    </svg>
  );
}

function IconAlertTriangle({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4.5l9 15.5H3z" />
      <line x1="12" y1="10" x2="12" y2="14.5" />
      <circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconLoader({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 3a9 9 0 106.36 2.64" />
    </svg>
  );
}

function StatCard({
  icon,
  label,
  value,
  tone = "default",
  onClick,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone?: "default" | "warn" | "ok";
  onClick?: () => void;
  active?: boolean;
}) {
  const className = ["stat-card", `stat-card-${tone}`, onClick ? "stat-card-actionable" : "", active ? "stat-card-active" : ""]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span className="stat-icon">{icon}</span>
      <span className="stat-body">
        <span className="stat-value">{value}</span>
        <span className="stat-label">{label}</span>
      </span>
    </>
  );

  if (!onClick) {
    return <div className={className}>{content}</div>;
  }

  return (
    <button type="button" className={className} onClick={onClick} aria-pressed={active}>
      {content}
    </button>
  );
}

function DashboardSkeleton() {
  return (
    <main className="dashboard-shell">
      <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
      <div className="skel skel-title" />
      <div className="skel skel-subtitle" />
      <div className="stat-grid">
        {Array.from({ length: 4 }).map((_, i) => (
          <div className="skel skel-stat" key={i} />
        ))}
      </div>
      <div className="skel skel-filterbar" />
      <div className="table-wrap">
        {Array.from({ length: 6 }).map((_, i) => (
          <div className="skel-row" key={i}>
            <div className="skel skel-avatar" />
            <div className="skel-row-lines">
              <div className="skel skel-line-short" />
              <div className="skel skel-line-long" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export default function DashboardClient() {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [query, setQuery] = useState("");
  const [yearFilter, setYearFilter] = useState<YearFilter>("upcoming");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  // Spring-only registrants: Spring sessions of students with no Fall
  // session in the selected registration year. Any Full Year purchase
  // starts in Fall, so those students are excluded too. Combines with the status
  // filter ("Needs pickup" + "Spring only" = new spring students still
  // needing materials).
  const [springOnly, setSpringOnly] = useState(false);
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);

  const signOutAndRedirect = useCallback(async () => {
    // Best-effort clear of the httpOnly cookie, then the client session.
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    await signOut(getClientAuth()).catch(() => {});
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    // The /login page establishes the client Firebase Auth session (and the
    // httpOnly cookie the server page checks). Here we just wait for that
    // session to rehydrate; if it's missing, go back to /login.
    return onAuthStateChanged(getClientAuth(), (user) => {
      if (user) {
        setSignedIn(true);
      } else {
        router.replace("/login?next=/dashboard");
      }
    });
  }, [router]);

  // Both come from the api service's cache (see @/lib/adminDataClient),
  // refetched whenever another admin or a sync changes them.
  const studentData = useAdminDataset<StudentRecord>("students", signedIn);
  const courseData = useAdminDataset<CourseRecord>("courses", signedIn);
  const { upsertRow: upsertCourse } = courseData;

  // A 401/403 means the session expired or the user was removed from
  // authorizedUsers after signing in — force a fresh login.
  const dataError = studentData.error ?? courseData.error;
  const sessionLost = dataError?.status === 401 || dataError?.status === 403;
  const authError = dataError && !sessionLost ? dataError.message : null;
  useEffect(() => {
    if (sessionLost) void signOutAndRedirect();
  }, [sessionLost, signOutAndRedirect]);

  const students = useMemo(
    () => new Map<string, StudentRecord>((studentData.rows ?? []).map(({ id, ...student }) => [id, student as StudentRecord])),
    [studentData.rows]
  );

  const courses = useMemo(() => {
    const next = new Map<string, CourseWithId[]>();
    for (const { studentId, ...data } of courseData.rows ?? []) {
      if (!studentId) continue;
      const list = next.get(studentId) ?? [];
      // Normalized once here so the Gender filter, column, and export all
      // see Brother/Sister rather than every checkout-form spelling.
      list.push({ ...data, gender: courseGender(data) });
      next.set(studentId, list);
    }
    return next;
  }, [courseData.rows]);

  const yearOptions = useMemo(() => {
    const years = new Set<string>();
    courses.forEach((list) => list.forEach((c) => years.add(c.academicYear)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [courses]);

  const genderOptions = useMemo(() => {
    const genders = new Set<string>();
    courses.forEach((list) => list.forEach((c) => {
      if (c.gender) genders.add(c.gender);
    }));
    return Array.from(genders).sort();
  }, [courses]);

  const courseNameOptions = useMemo(() => {
    const names = new Set<string>();
    courses.forEach((list) => list.forEach((c) => names.add(courseGroupName(c.productName))));
    return Array.from(names).sort();
  }, [courses]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();

    const all: StudentWithCourses[] = Array.from(students.entries()).map(([id, student]) => ({
      id,
      ...student,
      courses: courses.get(id) ?? [],
    }));

    return all
      .map((student) => {
        // Year/gender/course filters are per-course — a course's own
        // academicYear/gender/group don't vary between its sessions. Status
        // is per-session, so it's applied after expanding each surviving
        // course into its session entries (one for most courses, two for a
        // Full Year split course).
        const yearSessions = student.courses
          .filter((c) => courseMatchesYear(c, yearFilter))
          .flatMap((c) => courseSessionEntries(c));
        if (springOnly && yearSessions.some((entry) => entry.semester === "Fall" || entry.semester === "Full Year")) {
          return { ...student, matchingSessions: [] as SessionEntry[] };
        }
        const matchingSessions = student.courses
          .filter((c) => courseMatchesYear(c, yearFilter) && courseMatchesGender(c, genderFilter) && courseMatchesCourseName(c, courseFilter))
          .flatMap((c) => courseSessionEntries(c))
          .filter((entry) => sessionMatchesStatus(entry, statusFilter) && (!springOnly || entry.semester === "Spring"))
          .sort((a, b) => (a.course.purchasedOn < b.course.purchasedOn ? 1 : -1) || semesterRank(a.semester) - semesterRank(b.semester));
        return { ...student, matchingSessions };
      })
      .filter((student) => {
        if (student.matchingSessions.length === 0) return false;
        if (!q) return true;
        return [student.email, student.firstName, student.lastName, student.phone]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  }, [students, courses, query, yearFilter, statusFilter, springOnly, genderFilter, courseFilter]);

  const registrationStats = useMemo(() => {
    let needsPickup = 0;
    let pickedUp = 0;
    rows.forEach((student) => student.matchingSessions.forEach((entry) => (entry.pickedUp ? pickedUp++ : needsPickup++)));
    return { total: needsPickup + pickedUp, needsPickup, pickedUp };
  }, [rows]);

  // Builds one attendance sheet per (course, session, academic year) from
  // exactly what's currently on screen — respects the search box and every
  // filter above, same as the table below it.
  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      const exportRows = rows.map((student) => ({
        firstName: student.firstName,
        lastName: student.lastName,
        email: student.email,
        phone: student.phone,
        matchingSessions: student.matchingSessions.map((entry) => ({
          productName: entry.course.productName,
          variantOptions: entry.course.variantOptions,
          semester: entry.semester,
          academicYear: entry.course.academicYear,
          gender: entry.course.gender,
          studentType: entry.course.studentType,
          formResponses: entry.course.formResponses,
        })),
      }));
      const blob = await buildAttendanceWorkbook(exportRows);
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `tanwir-attendance-${dateStr}.xlsx`);
    } catch (error) {
      console.error("Failed to build attendance export:", error);
    } finally {
      setExporting(false);
    }
  }, [rows]);

  // Toggles one session's pickup state, writing to materialsPickup.<semester>
  // on the shared course doc rather than a flat field — a Full Year split
  // course has two of these on the same doc, toggled independently, so
  // marking Fall picked up in the fall never touches Spring's state when
  // spring registration/pickup comes around.
  async function togglePickup(studentId: string, entry: SessionEntry) {
    const key = `${studentId}/${entry.course.id}/${entry.semester}`;
    const nextPickedUp = !entry.pickedUp;

    setPending((prev) => new Set(prev).add(key));
    try {
      const row = await writeAdminData<CourseRecord>("courses/pickup", "POST", {
        studentId,
        courseId: entry.course.id,
        semester: entry.semester,
        pickedUp: nextPickedUp,
      });
      if (row) upsertCourse(row);
    } catch (error) {
      console.error(`Failed to update pickup status for ${key}:`, error);
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  if (authError) {
    return (
      <main className="dashboard-shell">
        <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
        <div className="state-card state-card-error">
          <IconAlertTriangle className="state-icon" />
          <h2>Couldn&apos;t load the dashboard</h2>
          <p>{authError}</p>
          <button type="button" className="login-btn" style={{ marginTop: "1rem" }} onClick={signOutAndRedirect}>
            Back to sign in
          </button>
        </div>
      </main>
    );
  }

  if (!signedIn || studentData.rows === null || courseData.rows === null) {
    return <DashboardSkeleton />;
  }

  const filtersActive = query.trim() !== "" || statusFilter !== "all" || springOnly || genderFilter !== "all" || courseFilter !== "all";

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link href="/" className="brand brand-link">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo" priority />
          <div>
            <h1>Registrations</h1>
            <p className="dashboard-subtitle">Track course registrations and materials pickup</p>
          </div>
        </Link>
        <div className="dashboard-header-actions">
          <button
            type="button"
            className="ec-btn"
            onClick={handleExport}
            disabled={exporting || rows.length === 0}
            title="Exports the students/courses currently shown below, one attendance tab per course session"
          >
            {exporting ? "Exporting…" : "Export attendance"}
          </button>
          <SignOutButton />
        </div>
      </header>

      <div className="stat-grid">
        <StatCard icon={<IconUsers className="stat-icon-svg" />} label="Students" value={rows.length} />
        <StatCard icon={<IconBookOpen className="stat-icon-svg" />} label="Registrations" value={registrationStats.total} />
        <StatCard
          icon={<IconPackage className="stat-icon-svg" />}
          label="Needs pickup"
          value={registrationStats.needsPickup}
          tone="warn"
          onClick={() => setStatusFilter(statusFilter === "needs-pickup" ? "all" : "needs-pickup")}
          active={statusFilter === "needs-pickup"}
        />
        <StatCard
          icon={<IconCheckCircle className="stat-icon-svg" />}
          label="Picked up"
          value={registrationStats.pickedUp}
          tone="ok"
          onClick={() => setStatusFilter(statusFilter === "picked-up" ? "all" : "picked-up")}
          active={statusFilter === "picked-up"}
        />
      </div>

      <div className="filter-bar">
        <div className="search-field">
          <IconSearch className="search-icon" />
          <input
            autoFocus
            type="text"
            className="search-input"
            placeholder="Search by name, email, or phone…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <label className="filter-field">
          <span>Registration</span>
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}>
            <option value="upcoming">{ACTIVE_REGISTRATION_ACADEMIC_YEAR} &amp; later (active)</option>
            <option value="all">All years</option>
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Gender</span>
          <select value={genderFilter} onChange={(event) => setGenderFilter(event.target.value)}>
            <option value="all">All</option>
            {genderOptions.map((gender) => (
              <option key={gender} value={gender}>
                {gender}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Course</span>
          <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>
            <option value="all">All courses</option>
            {courseNameOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <div className="segmented" role="group" aria-label="Materials status">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={statusFilter === option.value ? "segmented-btn active" : "segmented-btn"}
              aria-pressed={statusFilter === option.value}
              onClick={() => setStatusFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="segmented" role="group" aria-label="Session">
          <button
            type="button"
            className={springOnly ? "segmented-btn active" : "segmented-btn"}
            aria-pressed={springOnly}
            onClick={() => setSpringOnly((on) => !on)}
            title="Show students registered for Spring only: anyone with a Fall registration (including Full Year) is hidden"
          >
            Spring only
          </button>
        </div>
      </div>

      <div className="table-wrap">
        {rows.length > 0 && (
        <div className="table-scroll">
          <table className="crm-table">
            <thead>
              <tr>
                <th className="col-status" aria-label="Status" />
                <th>Student</th>
                <th>Phone</th>
                <th>Gender</th>
                <th>Student type</th>
                <th>Courses</th>
                <th className="col-chevron" aria-label="Expand" />
              </tr>
            </thead>
            <tbody>
              {rows.map((student) => {
                const needsPickup = student.matchingSessions.some((entry) => !entry.pickedUp);
                const isExpanded = expandedId === student.id;
                // Gender/student-type are per-person, not per-course, but only
                // captured at checkout — take them from the most relevant
                // (first) matching session rather than repeating a lookup.
                const gender = student.matchingSessions.find((entry) => entry.course.gender)?.course.gender;
                const studentType = student.matchingSessions.find((entry) => entry.course.studentType)?.course.studentType;

                return (
                  <Fragment key={student.id}>
                    <tr
                      className={isExpanded ? "student-tr expanded" : "student-tr"}
                      onClick={() => setExpandedId(isExpanded ? null : student.id)}
                    >
                      <td className="col-status">
                        <span className={needsPickup ? "status-pill warn" : "status-pill ok"}>
                          <span className="status-dot" aria-hidden="true" />
                          {needsPickup ? "Needs pickup" : "All set"}
                        </span>
                      </td>
                      <td className="col-student">
                        <div className="student-identity">
                          <span className="avatar" aria-hidden="true">
                            {initials(student)}
                          </span>
                          <div>
                            <div className="student-name">
                              {[student.firstName, student.lastName].filter(Boolean).join(" ") || student.email}
                            </div>
                            <div className="student-email">{student.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="col-phone" data-label="Phone">{student.phone || "—"}</td>
                      <td className="col-meta col-gender" data-label="Gender">{gender || "—"}</td>
                      <td className="col-meta col-student-type" data-label="Student type">{studentType || "—"}</td>
                      <td className="col-courses" data-label="Courses">
                        <span className="course-badge">{student.matchingSessions.length}</span>
                      </td>
                      <td className="col-chevron">
                        <IconChevronRight className="chevron-icon" />
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="course-detail-row">
                        <td colSpan={7}>
                          <table className="course-table">
                            <thead>
                              <tr>
                                <th>Course</th>
                                <th>Details</th>
                                <th>Purchased</th>
                                <th>Materials</th>
                              </tr>
                            </thead>
                            <tbody>
                              {student.matchingSessions.map((entry) => {
                                const course = entry.course;
                                const key = `${student.id}/${course.id}/${entry.semester}`;
                                const detail = courseDetail(course);
                                const pickedUpAt = formatTimestamp(entry.pickedUpAt);
                                const isPending = pending.has(key);
                                const registeredNames = enrolleeNames(course.formResponses);

                                return (
                                  <tr key={key}>
                                    <td className="col-course-name" data-label="Course">
                                      {courseLabel(course.productName, course.variantOptions, entry.semester, course.academicYear)}
                                      {entry.derived && (
                                        <span
                                          className="term-derived-badge"
                                          title="Split from a single Full Year purchase — separate Fall and Spring materials/attendance, tracked independently"
                                        >
                                          Full Year
                                        </span>
                                      )}
                                      {registeredNames.length > 0 && (
                                        <div className="course-enrollees" title="Names entered at checkout — may differ from the purchasing account">
                                          {registeredNames.length > 1 ? "Registered: " : "For: "}
                                          {registeredNames.join(", ")}
                                        </div>
                                      )}
                                    </td>
                                    <td className="col-detail" data-label="Details">{detail || "—"}</td>
                                    <td className="col-purchased" data-label="Purchased">{formatDate(course.purchasedOn)}</td>
                                    <td className="col-materials" data-label="Materials">
                                      <button
                                        type="button"
                                        className={entry.pickedUp ? "pickup-btn picked-up" : "pickup-btn"}
                                        disabled={isPending}
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          togglePickup(student.id, entry);
                                        }}
                                      >
                                        {isPending ? (
                                          <IconLoader className="btn-icon spin" />
                                        ) : entry.pickedUp ? (
                                          <IconCheck className="btn-icon" />
                                        ) : null}
                                        {isPending
                                          ? "Saving…"
                                          : entry.pickedUp
                                            ? `Picked up${pickedUpAt ? ` · ${pickedUpAt}` : ""}`
                                            : "Mark picked up"}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        )}

        {rows.length === 0 && (
          <div className="empty-state">
            <IconInbox className="empty-icon" />
            <h2>No registrations match</h2>
            <p>{filtersActive ? "Try adjusting your search or filters." : "No students have registered yet."}</p>
          </div>
        )}
      </div>
    </main>
  );
}
