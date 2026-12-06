"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { doc, onSnapshot, Timestamp } from "firebase/firestore";
import { getClientDb } from "@/lib/firebaseClient";

/**
 * Browser side of the api service's cached admin data (see
 * api/src/lib/adminData.ts). Instead of live listeners over whole
 * collections, a screen fetches a dataset from /api/data/{dataset} and
 * listens to one tiny doc, cacheVersions/admin, whose per-dataset counter
 * the api bumps after every write or sync — then refetches. Live updates
 * at one doc read per change instead of a full collection read per tab.
 */

export type Dataset = "students" | "courses" | "scholarships" | "contacts" | "eventRegistrations";
export type DatasetRow<T> = T & { id: string; studentId?: string };

// --- Wire format (mirrors api/src/lib/wire.ts) ---

/** Turns {__ts: millis} back into Timestamps so `instanceof Timestamp` checks keep working. */
function revive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.__ts === "number") return Timestamp.fromMillis(obj.__ts);
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, revive(v)]));
  }
  return value;
}

export const wire = {
  timestamp: (value: Timestamp) => ({ __ts: value.toMillis() }),
  serverTimestamp: () => ({ __op: "serverTimestamp" as const }),
  deleteField: () => ({ __op: "delete" as const }),
};

export class AdminDataError extends Error {
  constructor(
    message: string,
    readonly status: number | null
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: { method: string; body: unknown }): Promise<T> {
  const response = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init ? { "Content-Type": "application/json" } : undefined,
    body: init ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new AdminDataError(json?.message ?? `Request failed (${response.status})`, response.status);
  }
  return revive(json) as T;
}

/** Sends a write through admin's /api/data routes; resolves to the updated row. */
export async function writeAdminData<T>(path: string, method: "POST" | "PATCH", body: unknown): Promise<DatasetRow<T> | null> {
  const result = await request<{ row: DatasetRow<T> | null }>(`/api/data/${path}`, { method, body });
  return result.row;
}

function rowKey(row: { id: string; studentId?: string }): string {
  return row.studentId ? `${row.studentId}/${row.id}` : row.id;
}

/**
 * Loads `dataset` once `enabled`, then refetches whenever another admin (or
 * a sync) changes it. `rows` is null until the first load. `upsertRow`
 * applies a write's returned row immediately, ahead of the refetch.
 */
export function useAdminDataset<T>(dataset: Dataset, enabled: boolean) {
  const [rows, setRows] = useState<DatasetRow<T>[] | null>(null);
  const [error, setError] = useState<AdminDataError | null>(null);
  const latestFetch = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let lastVersion: unknown = Symbol("unset");

    const load = async () => {
      const fetchId = ++latestFetch.current;
      try {
        const data = await request<{ rows: DatasetRow<T>[] }>(`/api/data/${dataset}`);
        if (fetchId === latestFetch.current) {
          setRows(data.rows);
          setError(null);
        }
      } catch (cause) {
        if (fetchId === latestFetch.current) {
          setError(cause instanceof AdminDataError ? cause : new AdminDataError(String(cause), null));
        }
      }
    };

    return onSnapshot(
      doc(getClientDb(), "cacheVersions", "admin"),
      (snap) => {
        const version = snap.get(dataset) ?? null;
        if (version === lastVersion) return;
        lastVersion = version;
        void load();
      },
      (cause) => {
        // Can't subscribe (e.g. permission-denied after removal from
        // authorizedUsers) — surface it the same way as a failed fetch.
        setError(new AdminDataError(cause.message, cause.code === "permission-denied" ? 403 : null));
      }
    );
  }, [dataset, enabled]);

  const upsertRow = useCallback((row: DatasetRow<T>) => {
    setRows((prev) => (prev ? [...prev.filter((r) => rowKey(r) !== rowKey(row)), row] : prev));
  }, []);

  return { rows, error, upsertRow };
}
