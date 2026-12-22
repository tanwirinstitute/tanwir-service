import { getStore, type Store } from "@netlify/blobs";
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { z } from "zod";
import { DATASETS, datasetSchemas, isDataset, type Dataset } from "@tanwir/shared/adminData";
import { jsonValueSchema, toWire, type JsonValue } from "@tanwir/shared/firestore";
import { getDb } from "./firebase";
import type { Thrown } from "@tanwir/shared/errors";

export { DATASETS, isDataset, type Dataset };

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";
const VERSION_DOC = "cacheVersions/admin";
const STORE_NAME = "admin-data";
const PATCH_ATTEMPTS = 3;
const BLOB_TIMEOUT_MS = 4000;

export type Row = { [key: string]: JsonValue } & { id: string; studentId?: string };

const rowSchema = z.record(z.string(), jsonValueSchema).and(z.object({ id: z.string(), studentId: z.string().optional() }));

const cachedDatasetSchema = z.object({
  loadedAt: z.number(),
  rows: z.array(rowSchema),
});
type CachedDataset = z.infer<typeof cachedDatasetSchema>;

function studentIdOf(snap: DocumentSnapshot): string | undefined {
  return snap.ref.parent.parent?.id;
}

function rowFromSnapshot(dataset: Dataset, snap: DocumentSnapshot): Row {
  const record = datasetSchemas[dataset].parse(snap.data());
  const fields = z.record(z.string(), jsonValueSchema).parse(toWire(record));
  const row: Row = { ...fields, id: snap.id };
  if (dataset === "courses") row.studentId = studentIdOf(snap);
  return row;
}

function rowKey(row: Pick<Row, "id" | "studentId">): string {
  return row.studentId ? `${row.studentId}/${row.id}` : row.id;
}

function validRows(dataset: Dataset, docs: DocumentSnapshot[]): Row[] {
  const rows: Row[] = [];
  for (const doc of docs) {
    try {
      rows.push(rowFromSnapshot(dataset, doc));
    } catch (error) {
      console.error(`[adminData] skipping ${doc.ref.path}, it doesn't match the ${dataset} schema:`, error);
    }
  }
  return rows;
}

async function loadFromFirestore(dataset: Dataset): Promise<Row[]> {
  const db = getDb();
  if (dataset === "courses") {
    const snapshot = await db.collectionGroup("courses").get();
    return validRows(
      dataset,
      snapshot.docs.filter((doc) => doc.ref.path.startsWith(`${STUDENTS_COLLECTION}/`))
    );
  }
  const name = dataset === "students" ? STUDENTS_COLLECTION : dataset;
  const snapshot = await db.collection(name).get();
  return validRows(dataset, snapshot.docs);
}

const memory = new Map<string, { data: CachedDataset; etag: string }>();
let blobStore: Store | null | undefined;

function store(): Store | null {
  if (blobStore === undefined) {
    try {
      blobStore = getStore({ name: STORE_NAME, consistency: "strong" });
    } catch {
      blobStore = null;
    }
  }
  return blobStore;
}

async function timed<T>(label: string, work: Promise<T>): Promise<T> {
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${BLOB_TIMEOUT_MS}ms`)), BLOB_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    console.log(`[adminData] ${label} ${Date.now() - started}ms`);
  }
}

async function readCache(dataset: Dataset): Promise<{ data: CachedDataset; etag: string | undefined } | null> {
  const s = store();
  if (!s) return memory.get(dataset) ?? null;
  const entry = await timed(`blob get ${dataset}`, s.getWithMetadata(dataset, { type: "json" }));
  if (!entry) return null;
  const parsed = cachedDatasetSchema.safeParse(entry.data);
  return parsed.success ? { data: parsed.data, etag: entry.etag } : null;
}

async function writeCache(dataset: Dataset, data: CachedDataset, onlyIfMatch?: string): Promise<boolean> {
  const s = store();
  if (!s) {
    const current = memory.get(dataset);
    if (onlyIfMatch && current?.etag !== onlyIfMatch) return false;
    memory.set(dataset, { data, etag: String(Date.now() + Math.random()) });
    return true;
  }
  const result = await timed(`blob set ${dataset}`, s.setJSON(dataset, data, onlyIfMatch ? { onlyIfMatch } : undefined));
  return result.modified;
}

async function dropCache(dataset: Dataset): Promise<void> {
  const s = store();
  if (s) await timed(`blob delete ${dataset}`, s.delete(dataset));
  else memory.delete(dataset);
}

async function bumpVersions(datasets: Dataset[]): Promise<void> {
  await getDb()
    .doc(VERSION_DOC)
    .set(Object.fromEntries(datasets.map((d) => [d, FieldValue.increment(1)])), { merge: true });
}

export async function getDataset(dataset: Dataset): Promise<CachedDataset> {
  const cached = await readCache(dataset).catch((error: Thrown) => {
    console.error(`[adminData] cache read failed for ${dataset}, using Firestore:`, error);
    return null;
  });
  if (cached) return cached.data;
  const started = Date.now();
  const data = { loadedAt: Date.now(), rows: await loadFromFirestore(dataset) };
  console.log(`[adminData] firestore load ${dataset} ${data.rows.length} rows ${Date.now() - started}ms`);
  await writeCache(dataset, data).catch((error: Thrown) => {
    console.error(`[adminData] cache write failed for ${dataset}:`, error);
  });
  return data;
}

export async function reloadDatasets(datasets: Dataset[]): Promise<void> {
  for (const dataset of datasets) {
    await writeCache(dataset, { loadedAt: Date.now(), rows: await loadFromFirestore(dataset) });
  }
  await bumpVersions(datasets);
}

export async function refreshRow(dataset: Dataset, snap: DocumentSnapshot): Promise<Row | null> {
  const row = snap.exists ? rowFromSnapshot(dataset, snap) : null;
  const key = rowKey(row ?? { id: snap.id, studentId: dataset === "courses" ? studentIdOf(snap) : undefined });

  try {
    let patched = false;
    for (let attempt = 0; attempt < PATCH_ATTEMPTS && !patched; attempt++) {
      const cached = await readCache(dataset);
      if (!cached) {
        patched = true;
        break;
      }
      const rows = cached.data.rows.filter((r) => rowKey(r) !== key);
      if (row) rows.push(row);
      patched = await writeCache(dataset, { ...cached.data, rows }, cached.etag);
    }
    if (!patched) await dropCache(dataset);
  } catch (error) {
    console.error(`[adminData] cache patch failed for ${dataset}:`, error);
  }

  await bumpVersions([dataset]);
  return row;
}
