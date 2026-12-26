"use client";

import { useCallback, useMemo } from "react";
import { datasetStatus, useAdminDataset } from "@/lib/adminDataClient";
import { useAdminSession } from "@/lib/adminSession";
import { downloadCsv } from "@/lib/csv";
import { useUrlParam } from "@/lib/useUrlState";
import {
  filterRegistrations,
  groupEvents,
  REGISTRANT_CSV_HEADER,
  registrantCsvFilename,
  registrantCsvRows,
} from "./events";

export function useEvents() {
  const { signedIn, signOutAndRedirect } = useAdminSession("/events");
  const { rows, error } = useAdminDataset("eventRegistrations", signedIn);
  const [selectedEvent, setSelectedEvent] = useUrlParam("event", "");
  const [query, setQuery] = useUrlParam("q", "");

  const events = useMemo(() => groupEvents(rows ?? []), [rows]);
  const activeEvent = events.find((event) => event.key === selectedEvent) ?? events[0] ?? null;
  const visible = useMemo(() => filterRegistrations(activeEvent, query), [activeEvent, query]);

  const exportCsv = useCallback(() => {
    if (activeEvent) downloadCsv(registrantCsvFilename(activeEvent), REGISTRANT_CSV_HEADER, registrantCsvRows(visible));
  }, [activeEvent, visible]);

  return {
    ...datasetStatus(signedIn, { rows, error }),
    signOutAndRedirect,
    events,
    activeEvent,
    selectEvent: setSelectedEvent,
    query,
    setQuery,
    rows: visible,
    exportCsv,
  };
}
