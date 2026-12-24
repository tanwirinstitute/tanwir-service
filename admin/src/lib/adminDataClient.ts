"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot, Timestamp } from "firebase/firestore";
import { z } from "zod";
import { getClientAuth, getClientDb } from "@/lib/firebaseClient";
import { apiFetch } from "@/lib/tanwirApiClient";
import { endSession } from "@/lib/adminSession";
import {
  cacheVersionsSchema,
  isDataset,
  parseDatasetRows,
  type CacheVersions,
  type Dataset,
  type DatasetRow,
} from "@tanwir/shared/adminData";
import {
  apiFailureMessage,
  jsonValueSchema,
  reviveWire,
  type FirestoreValue,
  type JsonValue,
  type WireOp,
  type WireTimestamp,
} from "@tanwir/shared/firestore";
import { errorMessage } from "@tanwir/shared/errors";
import type { PickupRequest } from "@tanwir/shared/types/student";
import type { ScholarshipPatch } from "@tanwir/shared/types/scholarship";

export type { Dataset, DatasetRow };

export const wire = {
  timestamp: (value: Timestamp): WireTimestamp => ({ __ts: value.toMillis() }),
  serverTimestamp: (): WireOp => ({ __op: "serverTimestamp" }),
  deleteField: (): WireOp => ({ __op: "delete" }),
};

export class AdminDataError extends Error {
  constructor(
    message: string,
    readonly status: number | null
  ) {
    super(message);
  }
}

const rowsResponseSchema = z.object({ rows: z.array(jsonValueSchema) });
const rowResponseSchema = z.object({ row: jsonValueSchema.nullable() });

function revive(value: JsonValue): FirestoreValue {
  return reviveWire(value, (millis) => Timestamp.fromMillis(millis));
}

async function request(path: string, init?: { method: string; body: PickupRequest | ScholarshipPatch }): Promise<JsonValue> {
  let response: Response;
  try {
    response = await apiFetch(path, init ? { method: init.method, body: JSON.stringify(init.body) } : {});
  } catch (cause) {
    throw new AdminDataError(errorMessage(cause), cause instanceof TypeError ? null : 401);
  }
  const body = jsonValueSchema.nullable().catch(null).parse(await response.json().catch(() => null));
  const succeeded = z.object({ success: z.literal(true) }).safeParse(body).success;
  if (!response.ok || !succeeded) {
    throw new AdminDataError(apiFailureMessage(body, response.status), response.status);
  }
  return body;
}

async function writeRow<D extends Dataset>(
  dataset: D,
  path: string,
  method: "POST" | "PATCH",
  body: PickupRequest | ScholarshipPatch
): Promise<DatasetRow<D> | null> {
  const { row } = rowResponseSchema.parse(await request(`/api/admin-data/${path}`, { method, body }));
  return row === null ? null : (parseDatasetRows(dataset, [revive(row)])[0] ?? null);
}

export function updatePickup(pickup: PickupRequest): Promise<DatasetRow<"courses"> | null> {
  return writeRow("courses", "courses/pickup", "POST", pickup);
}

export function updateScholarship(id: string, patch: ScholarshipPatch): Promise<DatasetRow<"scholarships"> | null> {
  return writeRow("scholarships", `scholarships/${encodeURIComponent(id)}`, "PATCH", patch);
}

function rowKey(row: { id: string; studentId?: string }): string {
  return row.studentId ? `${row.studentId}/${row.id}` : row.id;
}

type Entry<D extends Dataset> = { rows: DatasetRow<D>[] | null; error: AdminDataError | null };
type Entries = { [D in Dataset]?: Entry<D> };
const EMPTY: { rows: null; error: null } = { rows: null, error: null };

class AdminDataStore {
  private entries: Entries = {};
  private listeners = new Map<Dataset, Set<() => void>>();
  private wanted = new Set<Dataset>();
  private versions = new Map<Dataset, number | null>();
  private lastVersions: CacheVersions | null = null;
  private stopListening: (() => void) | null = null;
  private fetchSeq = 0;
  private latestFetch = new Map<Dataset, number>();
  private watchingAuth = false;
  private authUid: string | null = null;
  private endingSession = false;

  get<D extends Dataset>(dataset: D): Entry<D> {
    return this.entries[dataset] ?? EMPTY;
  }

  subscribe(dataset: Dataset, listener: () => void): () => void {
    let set = this.listeners.get(dataset);
    if (!set) this.listeners.set(dataset, (set = new Set()));
    set.add(listener);
    return () => set.delete(listener);
  }

  want(dataset: Dataset): void {
    this.watchAuth();
    if (this.wanted.has(dataset)) return;
    this.wanted.add(dataset);
    if (this.lastVersions) this.versions.set(dataset, this.lastVersions[dataset] ?? null);
    void this.load(dataset);
    this.listen();
  }

  upsert<D extends Dataset>(dataset: D, row: DatasetRow<D>): void {
    const current = this.get(dataset);
    if (!current.rows) return;
    this.set(dataset, { ...current, rows: [...current.rows.filter((r) => rowKey(r) !== rowKey(row)), row] });
  }

  reset(): void {
    this.stopListening?.();
    this.stopListening = null;
    this.lastVersions = null;
    this.wanted.clear();
    this.versions.clear();
    this.latestFetch.clear();
    this.endingSession = false;
    const datasets = Object.keys(this.entries).filter(isDataset);
    this.entries = {};
    for (const dataset of datasets) this.notify(dataset);
  }

  private set<D extends Dataset>(dataset: D, entry: Entry<D>): void {
    this.entries = { ...this.entries, [dataset]: entry };
    this.notify(dataset);
    if (entry.error?.status === 401 || entry.error?.status === 403) this.endSession();
  }

  // Lives for the app's lifetime (the store is created once in the root layout).
  private watchAuth(): void {
    if (this.watchingAuth) return;
    this.watchingAuth = true;
    this.authUid = getClientAuth().currentUser?.uid ?? null;
    onAuthStateChanged(getClientAuth(), (user) => {
      const uid = user?.uid ?? null;
      if (uid !== this.authUid && this.authUid !== null) this.reset();
      this.authUid = uid;
    });
  }

  // The server rejected our session: sign out everywhere. useAdminSession then sees
  // no user and redirects to /login.
  private endSession(): void {
    if (this.endingSession) return;
    this.endingSession = true;
    void endSession();
  }

  private notify(dataset: Dataset): void {
    for (const listener of this.listeners.get(dataset) ?? []) listener();
  }

  private async load<D extends Dataset>(dataset: D): Promise<void> {
    const fetchId = ++this.fetchSeq;
    this.latestFetch.set(dataset, fetchId);
    try {
      const { rows } = rowsResponseSchema.parse(await request(`/api/admin-data/${dataset}`));
      const parsed = parseDatasetRows(dataset, rows.map(revive));
      if (this.latestFetch.get(dataset) === fetchId) this.set(dataset, { rows: parsed, error: null });
    } catch (cause) {
      if (this.latestFetch.get(dataset) !== fetchId) return;
      const error = cause instanceof AdminDataError ? cause : new AdminDataError(String(cause), null);
      this.set(dataset, { ...this.get(dataset), error });
    }
  }

  private listen(): void {
    if (this.stopListening) return;
    this.stopListening = onSnapshot(
      doc(getClientDb(), "cacheVersions", "admin"),
      (snap) => {
        const versions = cacheVersionsSchema.parse(snap.data() ?? {});
        this.lastVersions = versions;
        for (const dataset of this.wanted) {
          const version = versions[dataset] ?? null;
          const seen = this.versions.has(dataset);
          const previous = this.versions.get(dataset);
          this.versions.set(dataset, version);
          if (seen && previous !== version) void this.load(dataset);
        }
      },
      (cause) => {
        this.stopListening = null;
        const error = new AdminDataError(cause.message, cause.code === "permission-denied" ? 403 : null);
        for (const dataset of this.wanted) this.set(dataset, { ...this.get(dataset), error });
      }
    );
  }
}

const AdminDataContext = createContext<AdminDataStore | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new AdminDataStore());
  return createElement(AdminDataContext.Provider, { value: store }, children);
}

export function useAdminDataset<D extends Dataset>(dataset: D, enabled: boolean) {
  const store = useContext(AdminDataContext);
  if (!store) throw new Error("useAdminDataset needs <AdminDataProvider> (root layout)");

  const entry = useSyncExternalStore(
    useCallback(
      (onChange: () => void) => {
        const unsubscribe = store.subscribe(dataset, onChange);
        if (enabled) store.want(dataset);
        return unsubscribe;
      },
      [store, dataset, enabled]
    ),
    () => store.get(dataset),
    () => EMPTY
  );

  const upsertRow = useCallback((row: DatasetRow<D>) => store.upsert(dataset, row), [store, dataset]);

  return { rows: entry.rows, error: entry.error, upsertRow };
}
