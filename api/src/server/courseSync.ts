import { FieldValue, type WithFieldValue } from "firebase-admin/firestore";
import { getDb } from "@/lib/firebase";
import { fetchOrders, fetchProfileByEmail } from "@/lib/squarespaceOrders";
import { normalizeGender } from "@tanwir/shared/courseDisplay";
import { deriveTerm } from "@tanwir/shared/academicTerm";
import { buildEventRegistration, createEventClassifier, EVENT_REGISTRATIONS_COLLECTION } from "./eventRegistrations";
import type {
  SquarespaceFormSubmissionField,
  SquarespaceLineItem,
  SquarespaceOrder,
  SquarespaceVariantOption,
} from "@tanwir/shared/types/squarespaceOrders";
import type { CourseRecord } from "@tanwir/shared/types/student";
import { z } from "zod";

const syncStateSchema = z.object({ lastModifiedBefore: z.string().optional() });

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";
const SYNC_STATE_COLLECTION = "syncState";
const SYNC_STATE_DOC = "squarespaceOrders";

const COURSE_LINE_ITEM_TYPES = new Set(["SERVICE", "PAYWALL_PRODUCT"]);

const OVERLAP_BUFFER_MS = 5 * 60 * 1000;
const DEFAULT_LOOKBACK_MS = 24 * 60 * 60 * 1000;

export interface SyncSummary {
  ordersFetched: number;
  coursesSynced: number;
  coursesAlreadySynced: number;
  lineItemsSkippedNonCourse: number;
  eventRegistrationsSynced: number;
  eventRegistrationsAlreadySynced: number;
  ordersSkippedNoEmail: number;
  studentsNamedFromProfile: number;
  studentsNamedFromBilling: number;
  errors: number;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

interface ResolvedName {
  firstName: string | null;
  lastName: string | null;
  source: "profile" | "billing";
}

async function resolveStudentName(
  order: SquarespaceOrder,
  profileCache: Map<string, Awaited<ReturnType<typeof fetchProfileByEmail>>>
): Promise<ResolvedName> {
  const cacheKey = normalizeEmail(order.customerEmail);
  if (!profileCache.has(cacheKey)) {
    profileCache.set(cacheKey, await fetchProfileByEmail(order.customerEmail));
  }
  const profile = profileCache.get(cacheKey) ?? null;

  const profileFirst = profile?.firstName?.trim() || null;
  const profileLast = profile?.lastName?.trim() || null;
  if (profileFirst || profileLast) {
    return { firstName: profileFirst, lastName: profileLast, source: "profile" };
  }

  return {
    firstName: order.billingAddress?.firstName?.trim() || null,
    lastName: order.billingAddress?.lastName?.trim() || null,
    source: "billing",
  };
}

function flattenFormFields(
  fields: SquarespaceFormSubmissionField[] | null | undefined,
  fallbackPrefix = "Response"
): Record<string, string> {
  const result: Record<string, string> = {};
  (fields ?? []).forEach((field, index) => {
    result[field.label || `${fallbackPrefix} ${index + 1}`] = field.value;
  });
  return result;
}

const STUDENT_TYPE_VALUE_PATTERN = /new student|returning student/i;

function extractGender(order: SquarespaceOrder, lineItem: SquarespaceLineItem): string | null {
  const allFields = [...(order.formSubmission ?? []), ...(lineItem.customizations ?? [])];
  const answer = allFields.find((f) => /^gender$/i.test(f.label ?? ""))?.value || null;
  const variant = lineItem.variantOptions?.find((o) => o.optionName === "Gender")?.value;
  return normalizeGender(answer) ?? normalizeGender(variant) ?? answer;
}

function extractStudentType(order: SquarespaceOrder, lineItem: SquarespaceLineItem): string | null {
  const allFields = [...(order.formSubmission ?? []), ...(lineItem.customizations ?? [])];
  const labeled = allFields.find((f) => /^i am a$/i.test(f.label ?? ""));
  if (labeled) return labeled.value || null;

  const unlabeled = allFields.find((f) => !f.label && STUDENT_TYPE_VALUE_PATTERN.test(f.value ?? ""));
  return unlabeled?.value || null;
}

function flattenVariantOptions(options: SquarespaceVariantOption[] | null | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const option of options ?? []) {
    if (option.optionName) {
      result[option.optionName] = option.value;
    }
  }
  return result;
}

function buildCourseRecord(
  order: SquarespaceOrder,
  lineItem: SquarespaceLineItem,
  productTags: string[]
): WithFieldValue<CourseRecord> {
  const purchasedOn = order.createdOn;
  const variantOptions = flattenVariantOptions(lineItem.variantOptions);
  const { semester, academicYear } = deriveTerm(lineItem.productName, variantOptions.Plan, purchasedOn, productTags);

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    lineItemId: lineItem.id,
    productId: lineItem.productId,
    productName: lineItem.productName,
    lineItemType: lineItem.lineItemType,
    quantity: lineItem.quantity,
    pricePaid: lineItem.unitPricePaid,
    purchasedOn,
    semester,
    academicYear,
    gender: extractGender(order, lineItem),
    studentType: extractStudentType(order, lineItem),
    variantOptions,
    formResponses: { ...flattenFormFields(order.formSubmission), ...flattenFormFields(lineItem.customizations) },
    ...(order.discountLines?.length
      ? {
          discountLines: order.discountLines.map((d) => ({
            discountId: d.discountId,
            name: d.name,
            amount: d.amount,
            promoCode: d.promoCode,
            discountType: d.discountType,
          })),
        }
      : {}),
    syncedAt: FieldValue.serverTimestamp(),
  };
}

async function getSyncWindow(): Promise<{ modifiedAfter: string; modifiedBefore: string }> {
  const db = getDb();
  const stateDoc = await db.collection(SYNC_STATE_COLLECTION).doc(SYNC_STATE_DOC).get();
  const lastCursor = syncStateSchema.parse(stateDoc.data() ?? {}).lastModifiedBefore;

  const modifiedBefore = new Date().toISOString();
  const modifiedAfter = lastCursor
    ? new Date(new Date(lastCursor).getTime() - OVERLAP_BUFFER_MS).toISOString()
    : new Date(Date.now() - DEFAULT_LOOKBACK_MS).toISOString();

  return { modifiedAfter, modifiedBefore };
}

async function advanceSyncCursor(modifiedBefore: string): Promise<void> {
  const db = getDb();
  await db
    .collection(SYNC_STATE_COLLECTION)
    .doc(SYNC_STATE_DOC)
    .set({ lastModifiedBefore: modifiedBefore, lastRunAt: FieldValue.serverTimestamp() }, { merge: true });
}

export interface RunCourseSyncOptions {
  since?: string;
}

export async function runCourseSync(options?: RunCourseSyncOptions): Promise<SyncSummary> {
  const db = getDb();
  const { modifiedAfter, modifiedBefore } = options?.since
    ? { modifiedAfter: options.since, modifiedBefore: new Date().toISOString() }
    : await getSyncWindow();

  const orders = await fetchOrders(modifiedAfter, modifiedBefore);

  orders.sort((a, b) => a.createdOn.localeCompare(b.createdOn));

  const summary: SyncSummary = {
    ordersFetched: orders.length,
    coursesSynced: 0,
    coursesAlreadySynced: 0,
    lineItemsSkippedNonCourse: 0,
    eventRegistrationsSynced: 0,
    eventRegistrationsAlreadySynced: 0,
    ordersSkippedNoEmail: 0,
    studentsNamedFromProfile: 0,
    studentsNamedFromBilling: 0,
    errors: 0,
  };

  const profileCache = new Map<string, Awaited<ReturnType<typeof fetchProfileByEmail>>>();

  const eventClassifier = createEventClassifier();
  await eventClassifier.prime(orders);

  for (const order of orders) {
    const courseLineItems: SquarespaceLineItem[] = [];

    for (const lineItem of order.lineItems ?? []) {
      const eventMatch = eventClassifier.match(lineItem);
      if (eventMatch) {
        try {
          const registrationRef = db.collection(EVENT_REGISTRATIONS_COLLECTION).doc(lineItem.id);
          if ((await registrationRef.get()).exists) {
            summary.eventRegistrationsAlreadySynced++;
          } else {
            await registrationRef.set(buildEventRegistration(order, lineItem, eventMatch));
            summary.eventRegistrationsSynced++;
          }
        } catch (error) {
          console.error(`Failed to sync event registration ${lineItem.id} on order ${order.id}:`, error);
          summary.errors++;
        }
      } else if (COURSE_LINE_ITEM_TYPES.has(lineItem.lineItemType)) {
        courseLineItems.push(lineItem);
      } else {
        summary.lineItemsSkippedNonCourse++;
      }
    }

    if (courseLineItems.length === 0) {
      continue;
    }

    if (!order.customerEmail) {
      summary.ordersSkippedNoEmail++;
      continue;
    }

    try {
      const studentId = normalizeEmail(order.customerEmail);
      const studentRef = db.collection(STUDENTS_COLLECTION).doc(studentId);
      const studentSnapshot = await studentRef.get();

      const name = await resolveStudentName(order, profileCache);
      if (name.source === "profile") {
        summary.studentsNamedFromProfile++;
      } else {
        summary.studentsNamedFromBilling++;
      }

      await studentRef.set(
        {
          email: order.customerEmail,
          firstName: name.firstName,
          lastName: name.lastName,
          phone: order.billingAddress?.phone || null,
          updatedAt: FieldValue.serverTimestamp(),
          ...(studentSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
        },
        { merge: true }
      );

      for (const lineItem of courseLineItems) {
        const courseRef = studentRef.collection("courses").doc(lineItem.id);

        const existing = await courseRef.get();
        if (existing.exists) {
          summary.coursesAlreadySynced++;
          continue;
        }

        await courseRef.set(buildCourseRecord(order, lineItem, eventClassifier.productTags(lineItem.productId)));
        summary.coursesSynced++;
      }
    } catch (error) {
      console.error(`Failed to sync order ${order.id} for ${order.customerEmail}:`, error);
      summary.errors++;
    }
  }

  if (summary.errors === 0) {
    await advanceSyncCursor(modifiedBefore);
  }

  return summary;
}
