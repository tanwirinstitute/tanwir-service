import { getDb } from "@/lib/firebase";
import { normalizeCourseName, programForCourse } from "@tanwir/shared/coursePrograms";
import { z } from "zod";
import { semesterSchema, studentRecordSchema, type Semester, type StudentRecord } from "@tanwir/shared/types/student";
import { courseSessions, semesterRank } from "@tanwir/shared/courseSessions";
import { eventRegistrationRecordSchema } from "@tanwir/shared/types/event";
import { EVENT_REGISTRATIONS_COLLECTION } from "./eventRegistrations";
import type { Audience, CourseCatalogEntry, EventCatalogEntry, Recipient, SectionCatalogEntry } from "@tanwir/shared/types/email";
export type { Audience, CourseCatalogEntry, EventCatalogEntry, Recipient, SectionCatalogEntry };

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";

const optionalText = z.string().optional().catch(undefined);

const courseFieldsSchema = z.object({
  productName: optionalText,
  academicYear: optionalText,
  semester: semesterSchema.optional().catch(undefined),
});

function sessionSemesters(data: z.output<typeof courseFieldsSchema>): Semester[] {
  if (!data.semester) return [];
  const semesters = courseSessions(data.productName ?? "", data.semester).map((session) => session.semester);
  if (semesters.includes("Full Year")) return ["Fall", "Spring", "Full Year"];
  return semesters;
}

function sortSemesters(semesters: Iterable<string>): string[] {
  return Array.from(semesters).sort((a, b) => semesterRank(a) - semesterRank(b));
}

const eventCatalogFieldsSchema = z.object({
  productId: optionalText,
  productName: optionalText,
  registeredOn: optionalText,
});

function parseOrSkip<S extends z.ZodType>(schema: S, path: string, data: FirebaseFirestore.DocumentData | undefined): z.output<S> | null {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  console.error(`Skipping ${path}, it doesn't match the expected schema:`, result.error.issues);
  return null;
}

function studentName(data: Partial<StudentRecord>): string | null {
  const first = data.firstName?.trim();
  const last = data.lastName?.trim();
  return [first, last].filter(Boolean).join(" ") || null;
}

export async function getCourseCatalog(): Promise<CourseCatalogEntry[]> {
  const db = getDb();
  const snapshot = await db.collectionGroup("courses").select("productName", "academicYear", "semester").get();

  const byKey = new Map<string, { displayName: string; academicYear: string; productNames: Set<string>; semesters: Set<string> }>();
  for (const doc of snapshot.docs) {
    const data = courseFieldsSchema.parse(doc.data());
    const rawName = data.productName?.trim();
    if (!rawName || !data.academicYear) continue;

    const displayName = normalizeCourseName(rawName);
    const key = `${displayName}__${data.academicYear}`;
    let entry = byKey.get(key);
    if (!entry) {
      entry = { displayName, academicYear: data.academicYear, productNames: new Set(), semesters: new Set() };
      byKey.set(key, entry);
    }
    entry.productNames.add(rawName);
    for (const semester of sessionSemesters(data)) entry.semesters.add(semester);
  }

  const courseEntries: CourseCatalogEntry[] = Array.from(byKey, ([key, { displayName, academicYear, productNames, semesters }]) => ({
    key,
    displayName,
    academicYear,
    productNames: Array.from(productNames),
    semesters: sortSemesters(semesters),
  }));

  const programGroups = new Map<
    string,
    { displayName: string; academicYear: string; productNames: Set<string>; semesters: Set<string>; memberCourses: number }
  >();
  for (const course of courseEntries) {
    const program = programForCourse(course.displayName);
    if (!program) continue;

    const key = `program:${program}__${course.academicYear}`;
    let group = programGroups.get(key);
    if (!group) {
      group = { displayName: program, academicYear: course.academicYear, productNames: new Set(), semesters: new Set(), memberCourses: 0 };
      programGroups.set(key, group);
    }
    group.memberCourses += 1;
    for (const name of course.productNames) group.productNames.add(name);
    for (const semester of course.semesters) group.semesters.add(semester);
  }

  const programEntries: CourseCatalogEntry[] = Array.from(programGroups)
    .filter(([, group]) => group.memberCourses > 1)
    .map(([key, { displayName, academicYear, productNames, semesters }]) => ({
      key,
      displayName,
      academicYear,
      productNames: Array.from(productNames),
      semesters: sortSemesters(semesters),
    }));

  return [...programEntries, ...courseEntries].sort((a, b) => {
    if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
    const aIsProgram = a.key.startsWith("program:");
    const bIsProgram = b.key.startsWith("program:");
    if (aIsProgram !== bIsProgram) return aIsProgram ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });
}

export async function getSectionCatalog(): Promise<SectionCatalogEntry[]> {
  const db = getDb();
  const snapshot = await db.collectionGroup("courses").select("productName", "academicYear", "semester").get();

  const seen = new Set<string>();
  const sections: SectionCatalogEntry[] = [];
  for (const doc of snapshot.docs) {
    const data = courseFieldsSchema.parse(doc.data());
    const academicYear = data.academicYear;
    if (!academicYear) continue;
    for (const semester of sessionSemesters(data)) {
      const key = `${academicYear}__${semester}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sections.push({ academicYear, semester });
    }
  }

  return sections.sort((a, b) => b.academicYear.localeCompare(a.academicYear) || semesterRank(a.semester) - semesterRank(b.semester));
}

export async function getEventCatalog(): Promise<EventCatalogEntry[]> {
  const db = getDb();
  const snapshot = await db.collection(EVENT_REGISTRATIONS_COLLECTION).select("productId", "productName", "registeredOn").get();

  const byProduct = new Map<string, EventCatalogEntry>();
  for (const doc of snapshot.docs) {
    const data = eventCatalogFieldsSchema.parse(doc.data());
    if (!data.productId) continue;
    const registeredOn = data.registeredOn ?? "";
    const entry = byProduct.get(data.productId);
    if (entry) {
      entry.registrations += 1;
      if (registeredOn > entry.lastRegisteredOn) entry.lastRegisteredOn = registeredOn;
    } else {
      byProduct.set(data.productId, {
        productId: data.productId,
        productName: data.productName?.trim() || data.productId,
        registrations: 1,
        lastRegisteredOn: registeredOn,
      });
    }
  }

  return Array.from(byProduct.values()).sort((a, b) => b.lastRegisteredOn.localeCompare(a.lastRegisteredOn));
}

async function studentRefsToRecipients(studentRefs: FirebaseFirestore.DocumentReference[]): Promise<Recipient[]> {
  if (studentRefs.length === 0) return [];
  const db = getDb();
  const snapshots = await db.getAll(...studentRefs);
  const recipients: Recipient[] = [];
  for (const snap of snapshots) {
    if (!snap.exists) continue;
    const data = parseOrSkip(studentRecordSchema, snap.ref.path, snap.data());
    if (data) recipients.push({ email: data.email || snap.id, name: studentName(data) });
  }
  return recipients;
}

export async function resolveRecipients(audience: Audience): Promise<Recipient[]> {
  const db = getDb();

  if (audience.type === "all") {
    const snapshot = await db.collection(STUDENTS_COLLECTION).get();
    const recipients: Recipient[] = [];
    for (const doc of snapshot.docs) {
      const data = parseOrSkip(studentRecordSchema, doc.ref.path, doc.data());
      if (data) recipients.push({ email: data.email || doc.id, name: studentName(data) });
    }
    return recipients;
  }

  if (audience.type === "event") {
    const snapshot = await db.collection(EVENT_REGISTRATIONS_COLLECTION).where("productId", "==", audience.productId).get();
    const byEmail = new Map<string, Recipient>();
    for (const doc of snapshot.docs) {
      const data = parseOrSkip(eventRegistrationRecordSchema, doc.ref.path, doc.data());
      const email = data?.email.trim();
      if (!email) continue;
      const key = email.toLowerCase();
      if (!byEmail.has(key)) byEmail.set(key, { email, name: data?.name?.trim() || null });
    }
    return Array.from(byEmail.values());
  }

  const snapshot = await db.collectionGroup("courses").get();
  const studentRefsByPath = new Map<string, FirebaseFirestore.DocumentReference>();
  for (const doc of snapshot.docs) {
    const data = courseFieldsSchema.parse(doc.data());
    if (audience.academicYear && data.academicYear !== audience.academicYear) continue;
    if (audience.semester && !sessionSemesters(data).some((semester) => semester === audience.semester)) continue;
    if (audience.productNames && audience.productNames.length > 0 && !audience.productNames.includes(data.productName || "")) continue;

    const studentRef = doc.ref.parent.parent;
    if (studentRef) studentRefsByPath.set(studentRef.path, studentRef);
  }

  return studentRefsToRecipients(Array.from(studentRefsByPath.values()));
}
