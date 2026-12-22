import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { z } from "zod";
import { firestoreErrorCode, getDb } from "@/lib/firebase";
import { DEFAULT_QR_DESIGN, storedQrDesignSchema, type QrDesign } from "@tanwir/shared/qrDesign";
import { timestampSchema, type FirestoreTimestamp } from "@tanwir/shared/firestore";
import type { QrLinkActor, QrLinkRecord } from "@tanwir/shared/types/qr";
export type { QrLinkActor, QrLinkRecord };

const storedQrLinkSchema = z.object({
  label: z.string().catch(""),
  targetUrl: z.string().catch(""),
  design: storedQrDesignSchema,
  scanCount: z.number().catch(0),
  lastScannedAt: timestampSchema.nullish().catch(null),
  createdAt: timestampSchema.nullish().catch(null),
  updatedAt: timestampSchema.nullish().catch(null),
  createdBy: z
    .object({
      uid: z.string().catch(""),
      email: z.string().nullish().catch(null),
      name: z.string().nullish().catch(null),
    })
    .catch({ uid: "", email: null, name: null }),
});

const resolvableQrLinkSchema = z.object({ targetUrl: z.string().min(1) });

const COLLECTION = "qrLinks";

const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const GENERATED_SLUG_LENGTH = 7;
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const RESERVED_SLUGS = new Set(["api", "qr", "login", "dashboard", "email", "new", "edit"]);

export class QrLinkError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function toIso(value: FirestoreTimestamp | null | undefined): string | null {
  return value ? value.toDate().toISOString() : null;
}

export function normalizeTargetUrl(raw: string): string {
  if (!raw.trim()) {
    throw new QrLinkError("A destination URL is required", 400);
  }
  const candidate = raw.trim();
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new QrLinkError("Destination must be an absolute URL (https://…)", 400);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new QrLinkError("Destination must use http or https", 400);
  }
  return url.toString();
}

export function normalizeSlug(raw: string): string {
  const slug = raw.trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug)) {
    throw new QrLinkError("Slug must be 1-63 chars of a-z, 0-9 or hyphens (no leading/trailing hyphen)", 400);
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new QrLinkError(`"${slug}" is reserved and can't be used as a slug`, 400);
  }
  return slug;
}

function generateSlug(): string {
  const bytes = new Uint8Array(GENERATED_SLUG_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => SLUG_ALPHABET[b % SLUG_ALPHABET.length]).join("");
}

function mapRecord(slug: string, data: DocumentData | undefined): QrLinkRecord {
  const stored = storedQrLinkSchema.parse(data ?? {});
  return {
    slug,
    label: stored.label,
    targetUrl: stored.targetUrl,
    design: stored.design,
    scanCount: stored.scanCount,
    lastScannedAt: toIso(stored.lastScannedAt),
    createdAt: toIso(stored.createdAt),
    updatedAt: toIso(stored.updatedAt),
    createdBy: {
      uid: stored.createdBy.uid,
      email: stored.createdBy.email ?? null,
      name: stored.createdBy.name ?? null,
    },
  };
}

export async function listQrLinks(): Promise<QrLinkRecord[]> {
  const snapshot = await getDb().collection(COLLECTION).orderBy("createdAt", "desc").get();
  return snapshot.docs.map((doc) => mapRecord(doc.id, doc.data()));
}

export interface CreateQrLinkInput {
  label: string;
  targetUrl: string;
  slug?: string;
  design?: QrDesign;
  createdBy: QrLinkActor;
}

export async function createQrLink(input: CreateQrLinkInput): Promise<QrLinkRecord> {
  const targetUrl = normalizeTargetUrl(input.targetUrl);
  const label = input.label.trim();
  if (!label) throw new QrLinkError("A label is required", 400);
  const design = input.design ?? DEFAULT_QR_DESIGN;

  const db = getDb();
  const customSlug = input.slug?.trim();
  const slug = customSlug ? normalizeSlug(customSlug) : generateSlug();

  const ref = db.collection(COLLECTION).doc(slug);
  try {
    await ref.create({
      label,
      targetUrl,
      design,
      scanCount: 0,
      lastScannedAt: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: input.createdBy,
    });
  } catch (error) {
    if (firestoreErrorCode(error) === 6) {
      throw new QrLinkError(`Slug "${slug}" is already in use`, 409);
    }
    throw error;
  }

  const doc = await ref.get();
  return mapRecord(slug, doc.data());
}

export interface UpdateQrLinkInput {
  label?: string;
  targetUrl?: string;
  design?: QrDesign;
}

export async function updateQrLink(slug: string, input: UpdateQrLinkInput): Promise<QrLinkRecord> {
  const updates: { [field: string]: string | QrDesign | FieldValue } = { updatedAt: FieldValue.serverTimestamp() };

  if (input.targetUrl !== undefined) updates.targetUrl = normalizeTargetUrl(input.targetUrl);
  if (input.label !== undefined) {
    const label = input.label.trim();
    if (!label) throw new QrLinkError("A label is required", 400);
    updates.label = label;
  }
  if (input.design !== undefined) updates.design = input.design;
  if (input.targetUrl === undefined && input.label === undefined && input.design === undefined) {
    throw new QrLinkError("Nothing to update", 400);
  }

  const ref = getDb().collection(COLLECTION).doc(slug);
  try {
    await ref.update(updates);
  } catch (error) {
    if (firestoreErrorCode(error) === 5) {
      throw new QrLinkError("QR link not found", 404);
    }
    throw error;
  }

  const doc = await ref.get();
  return mapRecord(slug, doc.data());
}

export async function deleteQrLink(slug: string): Promise<void> {
  await getDb().collection(COLLECTION).doc(slug).delete();
}

export async function resolveQrLink(rawSlug: string): Promise<string | null> {
  if (!SLUG_PATTERN.test(rawSlug)) return null;

  const ref = getDb().collection(COLLECTION).doc(rawSlug);
  const doc = await ref.get();
  const parsed = resolvableQrLinkSchema.safeParse(doc.data());
  if (!parsed.success) return null;
  const { targetUrl } = parsed.data;

  try {
    await ref.update({ scanCount: FieldValue.increment(1), lastScannedAt: FieldValue.serverTimestamp() });
  } catch (error) {
    console.error(`Failed to record scan for QR link "${rawSlug}":`, error);
  }

  return targetUrl;
}
