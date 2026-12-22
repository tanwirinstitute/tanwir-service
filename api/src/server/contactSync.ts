import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { getDb } from "@/lib/firebase";
import { studentRecordSchema } from "@tanwir/shared/types/student";
import { contactRecordSchema, type ContactSource } from "@tanwir/shared/types/contact";

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";
const CONTACTS_COLLECTION = process.env.CONTACTS_COLLECTION || "contacts";

export interface ContactSyncSummary {
  studentsScanned: number;
  contactsWritten: number;
  studentsSkippedNoEmail: number;
  errors: number;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function pick(incoming: string | null, existing: string | null): string | null {
  return incoming && incoming.trim() ? incoming : existing;
}

interface ContactInput {
  source: ContactSource;
  sourceId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
}

async function upsertContact(db: Firestore, input: ContactInput): Promise<void> {
  const contactId = normalizeEmail(input.email);
  const contactRef = db.collection(CONTACTS_COLLECTION).doc(contactId);
  const existingSnapshot = await contactRef.get();
  const existing = existingSnapshot.exists ? contactRecordSchema.parse(existingSnapshot.data()) : null;

  const sources = (existing?.sources ?? []).filter(
    (entry) => !(entry.source === input.source && entry.sourceId === input.sourceId)
  );
  sources.push({ source: input.source, sourceId: input.sourceId, syncedAt: Timestamp.now() });

  await contactRef.set(
    {
      email: input.email,
      firstName: pick(input.firstName, existing?.firstName ?? null),
      lastName: pick(input.lastName, existing?.lastName ?? null),
      phone: pick(input.phone, existing?.phone ?? null),
      sources,
      updatedAt: FieldValue.serverTimestamp(),
      ...(existing ? {} : { createdAt: FieldValue.serverTimestamp() }),
    },
    { merge: true }
  );
}

export async function runContactSync(): Promise<ContactSyncSummary> {
  const db = getDb();
  const summary: ContactSyncSummary = {
    studentsScanned: 0,
    contactsWritten: 0,
    studentsSkippedNoEmail: 0,
    errors: 0,
  };

  const snapshot = await db.collection(STUDENTS_COLLECTION).get();

  for (const doc of snapshot.docs) {
    summary.studentsScanned++;
    const parsed = studentRecordSchema.safeParse(doc.data());
    if (!parsed.success) {
      console.error(`Skipping student ${doc.id}, it doesn't match the student schema:`, parsed.error.issues);
      summary.errors++;
      continue;
    }
    const data = parsed.data;
    if (!data.email) {
      summary.studentsSkippedNoEmail++;
      continue;
    }

    try {
      await upsertContact(db, {
        source: "student",
        sourceId: doc.id,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
      });
      summary.contactsWritten++;
    } catch (error) {
      console.error(`Failed to sync contact for student ${doc.id}:`, error);
      summary.errors++;
    }
  }

  return summary;
}
