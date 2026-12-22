"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot, Timestamp, type DocumentSnapshot } from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebaseClient";
import { apiFetch } from "@/lib/tanwirApiClient";

/**
 * Browser side of the api service's cached admin data (see
 * api/src/lib/adminData.ts). Instead of live listeners over whole
 * collections, a screen fetches a dataset from the api and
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

async function request<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await apiFetch(path, init ? { method: init.method, body: JSON.stringify(init.body) } : {});
  } catch (cause) {
    // Not signed in, or the api is unreachable.
    throw new AdminDataError(cause instanceof Error ? cause.message : String(cause), cause instanceof TypeError ? null : 401);
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new AdminDataError(json?.message ?? `Request failed (${response.status})`, response.status);
  }
  return revive(json) as T;
}

/** Sends a write to the api's /api/admin-data routes; resolves to the updated row. */
export async function writeAdminData<T>(path: string, method: "POST" | "PATCH", body: unknown): Promise<DatasetRow<T> | null> {
  const result = await request<{ row: DatasetRow<T> | null }>(`/api/admin-data/${path}`, { method, body });
  return result.row;
}

function rowKey(row: { id: string; studentId?: string }): string {
  return row.studentId ? `${row.studentId}/${row.id}` : row.id;
}

type Entry = { rows: DatasetRow<unknown>[] | null; error: AdminDataError | null };
const EMPTY: Entry = { rows: null, error: null };

/**
 * One store for the whole admin session, shared by every screen through
 * AdminDataProvider (mounted in the root layout, which stays mounted across
 * <Link> navigations). So:
 * - a dataset loaded on one screen is shown instantly on the next (courses
 *   is used by both Registrations and Scholarships), then kept live;
 * - there is one cacheVersions listener, not one per screen and dataset;
 * - the first fetch starts right away, not after that listener's first
 *   snapshot arrives.
 * Cleared on sign-out so one admin never sees another's cached data.
 */
class AdminDataStore {
  private entries = new Map<Dataset, Entry>();
  private listeners = new Map<Dataset, Set<() => void>>();
  /** Datasets some screen has asked for; kept loaded and live from then on. */
  private wanted = new Set<Dataset>();
  /** Last cacheVersions counter seen per dataset. */
  private versions = new Map<Dataset, unknown>();
  private lastSnapshot: DocumentSnapshot | null = null;
  private stopListening: (() => void) | null = null;
  private fetchSeq = 0;
  private latestFetch = new Map<Dataset, number>();

  get(dataset: Dataset): Entry {
    return this.entries.get(dataset) ?? EMPTY;
  }

  subscribe(dataset: Dataset, listener: () => void): () => void {
    let set = this.listeners.get(dataset);
    if (!set) this.listeners.set(dataset, (set = new Set()));
    set.add(listener);
    return () => set.delete(listener);
  }

  /** Loads `dataset` now unless already wanted, and keeps it live. */
  want(dataset: Dataset): void {
    if (this.wanted.has(dataset)) return;
    this.wanted.add(dataset);
    // The fetch starts after this snapshot, so it's at least that fresh.
    if (this.lastSnapshot) this.versions.set(dataset, this.lastSnapshot.get(dataset) ?? null);
    void this.load(dataset);
    this.listen();
  }

  upsert(dataset: Dataset, row: DatasetRow<unknown>): void {
    const current = this.get(dataset);
    if (!current.rows) return;
    this.set(dataset, { ...current, rows: [...current.rows.filter((r) => rowKey(r) !== rowKey(row)), row] });
  }

  /** Forgets everything (sign-out or a different user). */
  reset(): void {
    this.stopListening?.();
    this.stopListening = null;
    this.lastSnapshot = null;
    this.wanted.clear();
    this.versions.clear();
    this.latestFetch.clear(); // in-flight responses no longer match and are dropped
    const datasets = [...this.entries.keys()];
    this.entries.clear();
    for (const dataset of datasets) this.notify(dataset);
  }

  private set(dataset: Dataset, entry: Entry): void {
    this.entries.set(dataset, entry);
    this.notify(dataset);
  }

  private notify(dataset: Dataset): void {
    for (const listener of this.listeners.get(dataset) ?? []) listener();
  }

  private async load(dataset: Dataset): Promise<void> {
    const fetchId = ++this.fetchSeq;
    this.latestFetch.set(dataset, fetchId);
    try {
      const data = await request<{ rows: DatasetRow<unknown>[] }>(`/api/admin-data/${dataset}`);
      if (this.latestFetch.get(dataset) === fetchId) this.set(dataset, { rows: data.rows, error: null });
    } catch (cause) {
      if (this.latestFetch.get(dataset) !== fetchId) return;
      const error = cause instanceof AdminDataError ? cause : new AdminDataError(String(cause), null);
      this.set(dataset, { ...this.get(dataset), error });
    }
  }

  /** Refetches a wanted dataset whenever its cacheVersions counter moves. */
  private listen(): void {
    if (this.stopListening) return;
    this.stopListening = onSnapshot(
      doc(getClientDb(), "cacheVersions", "admin"),
      (snap) => {
        this.lastSnapshot = snap;
        for (const dataset of this.wanted) {
          const version = snap.get(dataset) ?? null;
          const seen = this.versions.has(dataset);
          const previous = this.versions.get(dataset);
          this.versions.set(dataset, version);
          // First snapshot only records the baseline: the initial fetch is
          // already running. (A change landing in the ~few hundred ms between
          // that fetch and this snapshot shows on the next change.)
          if (seen && previous !== version) void this.load(dataset);
        }
      },
      (cause) => {
        // Can't subscribe (e.g. permission-denied after removal from
        // administrators) — surface it the same way as a failed fetch.
        this.stopListening = null;
        const error = new AdminDataError(cause.message, cause.code === "permission-denied" ? 403 : null);
        for (const dataset of this.wanted) this.set(dataset, { ...this.get(dataset), error });
      }
    );
  }
}

const AdminDataContext = createContext<AdminDataStore | null>(null);

/** Shares one AdminDataStore across every admin screen; mount once, in the root layout. */
export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new AdminDataStore());

  useEffect(() => {
    let uid: string | null = null;
    return onAuthStateChanged(getClientAuth(), (user) => {
      if (user?.uid !== uid && uid !== null) store.reset();
      uid = user?.uid ?? null;
    });
  }, [store]);

  return createElement(AdminDataContext.Provider, { value: store }, children);
}

/**
 * The cached rows of `dataset` (null until first loaded), kept live as other
 * admins or syncs change it. Starts loading once `enabled`; rows already
 * loaded by an earlier screen are returned straight away. `upsertRow`
 * applies a write's returned row immediately, ahead of the refetch.
 */
export function useAdminDataset<T>(dataset: Dataset, enabled: boolean) {
  const store = useContext(AdminDataContext);
  if (!store) throw new Error("useAdminDataset needs <AdminDataProvider> (root layout)");

  useEffect(() => {
    if (enabled) store.want(dataset);
  }, [store, dataset, enabled]);

  const entry = useSyncExternalStore(
    useCallback((onChange: () => void) => store.subscribe(dataset, onChange), [store, dataset]),
    () => store.get(dataset),
    () => EMPTY
  );

  const upsertRow = useCallback((row: DatasetRow<T>) => store.upsert(dataset, row), [store, dataset]);

  return { rows: entry.rows as DatasetRow<T>[] | null, error: entry.error, upsertRow };
}
