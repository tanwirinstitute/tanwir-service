import { getStore, type Store } from "@netlify/blobs";
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { getDb } from "./firebase";
import { toWire } from "./wire";

/**
 * Cached read models for the admin dashboard. Every admin screen used to
 * open live Firestore listeners over whole collections (students + every
 * course ≈ 1,500 doc reads per tab, per page load). Now this service is the
 * only reader: each dataset is loaded from Firestore once, kept as a single
 * JSON blob in Netlify Blobs, and patched in place on writes.
 *
 * Change notification is pub/sub through one tiny Firestore doc
 * (cacheVersions/admin, one counter per dataset). Open admin tabs listen to
 * that doc only — one read per change — and refetch the dataset from here
 * when its counter moves.
 */

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";
const VERSION_DOC = "cacheVersions/admin";
const STORE_NAME = "admin-data";
const PATCH_ATTEMPTS = 3;

export const DATASETS = ["students", "courses", "scholarships", "contacts", "eventRegistrations"] as const;
export type Dataset = (typeof DATASETS)[number];

export function isDataset(value: string): value is Dataset {
  return (DATASETS as readonly string[]).includes(value);
}

/** One cached row: the doc's fields in wire format, plus its id (and studentId for courses). */
export type Row = Record<string, unknown> & { id: string; studentId?: string };

interface CachedDataset {
  loadedAt: number;
  rows: Row[];
}

function rowFromSnapshot(dataset: Dataset, snap: DocumentSnapshot): Row {
  const row: Row = { ...(toWire(snap.data()) as Record<string, unknown>), id: snap.id };
  if (dataset === "courses") row.studentId = snap.ref.parent.parent!.id;
  return row;
}

/** Cache key for a row within its dataset (course ids are only unique per student). */
function rowKey(row: Pick<Row, "id" | "studentId">): string {
  return row.studentId ? `${row.studentId}/${row.id}` : row.id;
}

async function loadFromFirestore(dataset: Dataset): Promise<Row[]> {
  const db = getDb();
  if (dataset === "courses") {
    // collectionGroup also matches the unrelated top-level "courses"
    // curriculum catalog — keep only docs nested under students/.
    const snapshot = await db.collectionGroup("courses").get();
    return snapshot.docs
      .filter((doc) => doc.ref.path.startsWith(`${STUDENTS_COLLECTION}/`))
      .map((doc) => rowFromSnapshot(dataset, doc));
  }
  const name = dataset === "students" ? STUDENTS_COLLECTION : dataset;
  const snapshot = await db.collection(name).get();
  return snapshot.docs.map((doc) => rowFromSnapshot(dataset, doc));
}

// --- Blob store, with an in-memory stand-in outside Netlify (local dev) ---

const memory = new Map<string, { data: CachedDataset; etag: string }>();
let blobStore: Store | null | undefined;

function store(): Store | null {
  if (blobStore === undefined) {
    try {
      blobStore = getStore({ name: STORE_NAME, consistency: "strong" });
    } catch {
      // MissingBlobsEnvironmentError: not running on Netlify / netlify dev.
      blobStore = null;
    }
  }
  return blobStore;
}

async function readCache(dataset: Dataset): Promise<{ data: CachedDataset; etag: string | undefined } | null> {
  const s = store();
  if (!s) return memory.get(dataset) ?? null;
  const entry = await s.getWithMetadata(dataset, { type: "json" });
  return entry ? { data: entry.data as CachedDataset, etag: entry.etag } : null;
}

/** Returns false when onlyIfMatch lost a race with another writer. */
async function writeCache(dataset: Dataset, data: CachedDataset, onlyIfMatch?: string): Promise<boolean> {
  const s = store();
  if (!s) {
    const current = memory.get(dataset);
    if (onlyIfMatch && current?.etag !== onlyIfMatch) return false;
    memory.set(dataset, { data, etag: String(Date.now() + Math.random()) });
    return true;
  }
  const result = await s.setJSON(dataset, data, onlyIfMatch ? { onlyIfMatch } : undefined);
  return result.modified;
}

async function dropCache(dataset: Dataset): Promise<void> {
  const s = store();
  if (s) await s.delete(dataset);
  else memory.delete(dataset);
}

async function bumpVersions(datasets: Dataset[]): Promise<void> {
  await getDb()
    .doc(VERSION_DOC)
    .set(Object.fromEntries(datasets.map((d) => [d, FieldValue.increment(1)])), { merge: true });
}

// --- Public API ---

/** The cached dataset, loading it from Firestore on a miss. */
export async function getDataset(dataset: Dataset): Promise<CachedDataset> {
  const cached = await readCache(dataset);
  if (cached) return cached.data;
  const data = { loadedAt: Date.now(), rows: await loadFromFirestore(dataset) };
  await writeCache(dataset, data);
  return data;
}

/** Reloads whole datasets from Firestore (e.g. after a sync) and notifies open admin tabs. */
export async function reloadDatasets(datasets: Dataset[]): Promise<void> {
  for (const dataset of datasets) {
    await writeCache(dataset, { loadedAt: Date.now(), rows: await loadFromFirestore(dataset) });
  }
  await bumpVersions(datasets);
}

/**
 * Re-reads one doc after a write and swaps it into the cached dataset (one
 * Firestore read instead of reloading the collection). Conditional on the
 * blob's etag so two admins saving at once can't drop each other's change;
 * if it keeps losing the race the cache is dropped and reloads on next read.
 */
export async function refreshRow(dataset: Dataset, snap: DocumentSnapshot): Promise<Row | null> {
  const row = snap.exists ? rowFromSnapshot(dataset, snap) : null;
  const key = rowKey(row ?? { id: snap.id, studentId: dataset === "courses" ? snap.ref.parent.parent!.id : undefined });

  let patched = false;
  for (let attempt = 0; attempt < PATCH_ATTEMPTS && !patched; attempt++) {
    const cached = await readCache(dataset);
    if (!cached) {
      patched = true; // Nothing cached yet; the next read loads fresh data.
      break;
    }
    const rows = cached.data.rows.filter((r) => rowKey(r) !== key);
    if (row) rows.push(row);
    patched = await writeCache(dataset, { ...cached.data, rows }, cached.etag);
  }
  if (!patched) await dropCache(dataset);

  await bumpVersions([dataset]);
  return row;
}
