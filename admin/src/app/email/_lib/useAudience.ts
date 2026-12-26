"use client";

import { useCallback, useMemo, useState } from "react";
import type { CourseCatalogEntry, EventCatalogEntry, SectionCatalogEntry } from "@tanwir/shared/types/email";
import {
  INITIAL_AUDIENCE,
  audienceLabel,
  findCourse,
  groupByAcademicYear,
  hasAudienceSelection,
  sectionGroups,
  selectCourse,
  selectEvent,
  selectSection,
  selectionForType,
  toAudienceRequest,
  type AudienceSelection,
  type AudienceType,
} from "./audience";

export interface AudienceCatalog {
  courses: CourseCatalogEntry[];
  sections: SectionCatalogEntry[];
  events: EventCatalogEntry[];
}

export function useAudience({ courses, sections, events }: AudienceCatalog) {
  const [selection, setSelection] = useState<AudienceSelection>(INITIAL_AUDIENCE);

  const selectedCourse = useMemo(() => findCourse(selection, courses), [selection, courses]);
  const courseGroups = useMemo(() => groupByAcademicYear(courses), [courses]);
  const termGroups = useMemo(() => sectionGroups(selectedCourse, sections), [selectedCourse, sections]);
  const request = useMemo(() => toAudienceRequest(selection, courses), [selection, courses]);
  const label = useMemo(() => audienceLabel(selection, courses, events), [selection, courses, events]);

  const setType = useCallback(
    (type: AudienceType) => setSelection((current) => (current.type === type ? current : selectionForType(type))),
    []
  );
  const setEvent = useCallback((productId: string) => setSelection(selectEvent(productId)), []);
  const setCourse = useCallback(
    (courseKey: string) => setSelection((current) => selectCourse(current, courseKey, courses)),
    [courses]
  );
  const setSection = useCallback((sectionKey: string) => setSelection((current) => selectSection(current, sectionKey)), []);

  return {
    selection,
    hasSelection: hasAudienceSelection(selection),
    request,
    label,
    events,
    courseGroups,
    termGroups,
    selectedCourse,
    setType,
    setEvent,
    setCourse,
    setSection,
  };
}

export type AudienceModel = ReturnType<typeof useAudience>;
