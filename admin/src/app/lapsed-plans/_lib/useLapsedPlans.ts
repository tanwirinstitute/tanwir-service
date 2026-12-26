"use client";

import { useCallback, useMemo } from "react";
import type { LapsedPlansReport } from "@tanwir/shared/types/lapsedPlans";
import { downloadCsv } from "@/lib/csv";
import { useUrlParam } from "@/lib/useUrlState";
import {
  ALL_COURSES,
  CSV_HEADER,
  STATUS_FILTER_VALUES,
  courseOptions,
  csvFilename,
  csvRows,
  filterPlans,
  planStats,
} from "./lapsedPlans";

const NO_PLANS: LapsedPlansReport["plans"] = [];

export function useLapsedPlans(report: LapsedPlansReport | null) {
  const [query, setQuery] = useUrlParam("q", "");
  const [product, setProduct] = useUrlParam("product", ALL_COURSES);
  const [status, setStatus] = useUrlParam("status", "all", STATUS_FILTER_VALUES);

  const plans = report?.plans ?? NO_PLANS;
  const products = useMemo(() => courseOptions(plans), [plans]);
  const rows = useMemo(() => filterPlans(plans, { query, product, status }), [plans, query, product, status]);
  const stats = useMemo(() => planStats(plans, rows), [plans, rows]);

  const academicYear = report?.academicYear;
  const exportCsv = useCallback(
    () => downloadCsv(csvFilename(academicYear ?? ""), CSV_HEADER, csvRows(rows)),
    [rows, academicYear]
  );

  return {
    filters: { query, product, status, setQuery, setProduct, setStatus },
    products,
    rows,
    stats,
    exportCsv,
  };
}
