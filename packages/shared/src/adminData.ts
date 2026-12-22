import { z } from "zod";
import type { FirestoreValue } from "./firestore";
import { contactRecordSchema } from "./types/contact";
import { eventRegistrationRecordSchema } from "./types/event";
import { scholarshipRecordSchema } from "./types/scholarship";
import { courseRecordSchema, studentRecordSchema } from "./types/student";

export const datasetSchemas = {
  students: studentRecordSchema,
  courses: courseRecordSchema,
  scholarships: scholarshipRecordSchema,
  contacts: contactRecordSchema,
  eventRegistrations: eventRegistrationRecordSchema,
};

export type Dataset = keyof typeof datasetSchemas;

export const DATASETS = ["students", "courses", "scholarships", "contacts", "eventRegistrations"] as const satisfies readonly Dataset[];

export const datasetSchema = z.enum(DATASETS);

export function isDataset(value: string): value is Dataset {
  return datasetSchema.safeParse(value).success;
}

export type DatasetRecord<D extends Dataset> = z.infer<(typeof datasetSchemas)[D]>;

export type DatasetRow<D extends Dataset> = DatasetRecord<D> & { id: string; studentId?: string };

const rowFieldsSchema = z.object({ id: z.string(), studentId: z.string().optional() });

export const cacheVersionsSchema = z.partialRecord(datasetSchema, z.number());
export type CacheVersions = z.infer<typeof cacheVersionsSchema>;

export const reloadRequestSchema = z.object({
  datasets: z.array(z.string()).optional(),
});

type RowParsers = { [D in Dataset]: (rows: FirestoreValue) => DatasetRow<D>[] };

const rowParsers: RowParsers = {
  students: (rows) => z.array(studentRecordSchema.and(rowFieldsSchema)).parse(rows),
  courses: (rows) => z.array(courseRecordSchema.and(rowFieldsSchema)).parse(rows),
  scholarships: (rows) => z.array(scholarshipRecordSchema.and(rowFieldsSchema)).parse(rows),
  contacts: (rows) => z.array(contactRecordSchema.and(rowFieldsSchema)).parse(rows),
  eventRegistrations: (rows) => z.array(eventRegistrationRecordSchema.and(rowFieldsSchema)).parse(rows),
};

export function parseDatasetRows<D extends Dataset>(dataset: D, rows: FirestoreValue): DatasetRow<D>[] {
  const parse: RowParsers[D] = rowParsers[dataset];
  return parse(rows);
}
