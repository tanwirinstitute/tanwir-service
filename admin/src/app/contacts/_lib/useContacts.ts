"use client";

import { useCallback, useMemo } from "react";
import type { ContactSource } from "@tanwir/shared/types/contact";
import { datasetStatus, useAdminDataset } from "@/lib/adminDataClient";
import { useAdminSession } from "@/lib/adminSession";
import { useUrlParam } from "@/lib/useUrlState";
import { countBySource, filterContacts, SOURCE_FILTERS, type SourceFilter } from "./contacts";

export function useContacts() {
  const { signedIn, signOutAndRedirect } = useAdminSession("/contacts");
  const { rows, error } = useAdminDataset("contacts", signedIn);
  const [query, setQuery] = useUrlParam("q", "");
  const [sourceFilter, setSourceFilter] = useUrlParam<SourceFilter>("source", "all", SOURCE_FILTERS);

  const contacts = useMemo(() => rows ?? [], [rows]);
  const sourceCounts = useMemo(() => countBySource(contacts), [contacts]);
  const visible = useMemo(() => filterContacts(contacts, query, sourceFilter), [contacts, query, sourceFilter]);

  const toggleSource = useCallback(
    (source: ContactSource) => setSourceFilter(sourceFilter === source ? "all" : source),
    [sourceFilter, setSourceFilter]
  );
  const showAll = useCallback(() => setSourceFilter("all"), [setSourceFilter]);

  return {
    ...datasetStatus(signedIn, { rows, error }),
    signOutAndRedirect,
    totalCount: contacts.length,
    sourceCounts,
    sourceFilter,
    toggleSource,
    showAll,
    query,
    setQuery,
    rows: visible,
    filtersActive: query.trim() !== "" || sourceFilter !== "all",
  };
}
