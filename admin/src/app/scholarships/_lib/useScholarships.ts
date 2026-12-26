"use client";

import { useMemo, useState } from "react";
import { datasetStatus, useAdminDataset } from "@/lib/adminDataClient";
import { useAdminSession } from "@/lib/adminSession";
import { useUrlParam } from "@/lib/useUrlState";
import {
  classifyScholarships,
  CONSENT_FILTERS,
  DEFAULT_FILTERS,
  filterScholarshipRows,
  filtersActive,
  groupCoursesByStudent,
  STATUS_FILTERS,
  summarizeScholarships,
  ZAKAT_FILTERS,
  type ScholarshipFilters,
} from "./scholarships";

export function useScholarships() {
  const { signedIn, signOutAndRedirect } = useAdminSession("/scholarships");
  const scholarshipData = useAdminDataset("scholarships", signedIn);
  const courseData = useAdminDataset("courses", signedIn);

  const [query, setQuery] = useUrlParam("q", DEFAULT_FILTERS.query);
  const [status, setStatus] = useUrlParam("status", DEFAULT_FILTERS.status, STATUS_FILTERS);
  const [zakat, setZakat] = useUrlParam("zakat", DEFAULT_FILTERS.zakat, ZAKAT_FILTERS);
  const [consent, setConsent] = useUrlParam("consent", DEFAULT_FILTERS.consent, CONSENT_FILTERS);
  const filters = useMemo<ScholarshipFilters>(() => ({ query, status, zakat, consent }), [query, status, zakat, consent]);

  const [editingId, setEditingId] = useState<string | null>(null);

  const coursesByStudent = useMemo(() => groupCoursesByStudent(courseData.rows ?? []), [courseData.rows]);
  const classified = useMemo(
    () => classifyScholarships(scholarshipData.rows ?? [], coursesByStudent),
    [scholarshipData.rows, coursesByStudent]
  );
  const rows = useMemo(() => filterScholarshipRows(classified, filters), [classified, filters]);
  const summary = useMemo(() => summarizeScholarships(classified), [classified]);
  const editing = useMemo(
    () => (editingId === null ? null : (scholarshipData.rows?.find((s) => s.id === editingId) ?? null)),
    [scholarshipData.rows, editingId]
  );

  return {
    ...datasetStatus(signedIn, scholarshipData, courseData),
    signOutAndRedirect,
    rows,
    summary,
    filters,
    filtersActive: filtersActive(filters),
    setQuery,
    setStatus,
    setZakat,
    setConsent,
    toggleApproved: () => setStatus(status === "approved" ? "all" : "approved"),
    toggleZakat: () => setZakat(zakat === "yes" ? "all" : "yes"),
    toggleConsent: () => setConsent(consent === "yes" ? "all" : "yes"),
    editing,
    startEditing: setEditingId,
    stopEditing: () => setEditingId(null),
  };
}

export type ScholarshipsView = ReturnType<typeof useScholarships>;
