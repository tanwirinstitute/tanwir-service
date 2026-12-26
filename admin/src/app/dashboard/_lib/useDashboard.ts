"use client";

import { useCallback, useMemo, useState } from "react";
import { datasetStatus, updatePickup, useAdminDataset } from "@/lib/adminDataClient";
import { useAdminSession } from "@/lib/adminSession";
import { downloadBlob } from "@/lib/download";
import { useUrlFlag, useUrlParam } from "@/lib/useUrlState";
import { buildAttendanceWorkbook } from "./exportAttendance";
import {
  attendanceFilename,
  coursesByStudent,
  filterOptions,
  filterStudents,
  filtersActive,
  normalizeCourses,
  pickupKey,
  registrationStats,
  STATUS_VALUES,
  toAttendanceStudents,
  type CourseRow,
  type DashboardFilters,
  type SessionEntry,
  type StatusFilter,
  type StudentView,
} from "./dashboard";

export type DashboardFilterActions = {
  setQuery: (value: string) => void;
  setYear: (value: string) => void;
  setStatus: (value: StatusFilter) => void;
  toggleStatus: (value: StatusFilter) => void;
  toggleSpringOnly: () => void;
  setGender: (value: string) => void;
  setCourse: (value: string) => void;
};

function useDashboardFilters(): [DashboardFilters, DashboardFilterActions] {
  const [query, setQuery] = useUrlParam("q", "");
  const [year, setYear] = useUrlParam("year", "upcoming");
  const [status, setStatus] = useUrlParam("status", "all", STATUS_VALUES);
  const [springOnly, setSpringOnly] = useUrlFlag("springOnly");
  const [gender, setGender] = useUrlParam("gender", "all");
  const [course, setCourse] = useUrlParam("course", "all");

  const filters = useMemo(
    () => ({ query, year, status, springOnly, gender, course }),
    [query, year, status, springOnly, gender, course]
  );
  const actions = useMemo(
    () => ({
      setQuery,
      setYear,
      setStatus,
      toggleStatus: (value: StatusFilter) => setStatus(status === value ? "all" : value),
      toggleSpringOnly: () => setSpringOnly(!springOnly),
      setGender,
      setCourse,
    }),
    [setQuery, setYear, setStatus, status, setSpringOnly, springOnly, setGender, setCourse]
  );
  return [filters, actions];
}

function usePickupToggle(upsertCourse: (row: CourseRow) => void) {
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());

  const togglePickup = useCallback(
    async (studentId: string, entry: SessionEntry) => {
      const key = pickupKey(studentId, entry);
      setPending((prev) => new Set(prev).add(key));
      try {
        const row = await updatePickup({
          studentId,
          courseId: entry.course.id,
          semester: entry.semester,
          pickedUp: !entry.pickedUp,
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
    },
    [upsertCourse]
  );

  return { pending, togglePickup };
}

function useAttendanceExport(rows: readonly StudentView[]) {
  const [exporting, setExporting] = useState(false);

  const exportAttendance = useCallback(async () => {
    setExporting(true);
    try {
      const blob = await buildAttendanceWorkbook(toAttendanceStudents(rows));
      downloadBlob(blob, attendanceFilename(new Date()));
    } catch (error) {
      console.error("Failed to build attendance export:", error);
    } finally {
      setExporting(false);
    }
  }, [rows]);

  return { exporting, exportAttendance };
}

export function useDashboard() {
  const { signedIn, signOutAndRedirect } = useAdminSession("/dashboard");
  const studentData = useAdminDataset("students", signedIn);
  const courseData = useAdminDataset("courses", signedIn);
  const [filters, filterActions] = useDashboardFilters();

  const courses = useMemo(() => normalizeCourses(courseData.rows ?? []), [courseData.rows]);
  const byStudent = useMemo(() => coursesByStudent(courses), [courses]);
  const options = useMemo(() => filterOptions(courses), [courses]);
  const rows = useMemo(() => filterStudents(studentData.rows ?? [], byStudent, filters), [studentData.rows, byStudent, filters]);
  const stats = useMemo(() => registrationStats(rows), [rows]);

  const { pending, togglePickup } = usePickupToggle(courseData.upsertRow);
  const { exporting, exportAttendance } = useAttendanceExport(rows);

  const { loading, loadError: error } = datasetStatus(signedIn, studentData, courseData);

  return {
    error,
    loading,
    signOutAndRedirect,
    filters,
    filterActions,
    filtersActive: filtersActive(filters),
    options,
    rows,
    stats,
    pending,
    togglePickup,
    exporting,
    exportAttendance,
  };
}
