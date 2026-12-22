import { getDb } from "@/lib/firebase";
import { getCourseListPrice } from "@tanwir/shared/coursePricing";
import { courseLabel } from "@tanwir/shared/courseDisplay";
import { fetchOrders, fetchProductsByIds } from "@/lib/squarespaceOrders";
import { ACTIVE_REGISTRATION_ACADEMIC_YEAR, deriveTerm } from "@tanwir/shared/academicTerm";
import type { SquarespaceLineItem, SquarespaceOrder } from "@tanwir/shared/types/squarespaceOrders";
import type { LapsedPlan, LapsedPlansReport } from "@tanwir/shared/types/lapsedPlans";
import { studentRecordSchema } from "@tanwir/shared/types/student";
export type { LapsedPlan, LapsedPlansReport };

const STUDENTS_COLLECTION = process.env.STUDENTS_COLLECTION || "students";
const COURSE_LINE_ITEM_TYPES = new Set(["SERVICE", "PAYWALL_PRODUCT"]);

const MISSED_AFTER_DAYS = 1;

const CANCEL_AFTER_DAYS = 15;

const DAY_MS = 86_400_000;

const PAID_IN_FULL_TOLERANCE = 1;

interface Enrollment {
  lineItem: SquarespaceLineItem;
  orders: SquarespaceOrder[];
}

function lineItemNet(order: SquarespaceOrder, lineItem: SquarespaceLineItem): number {
  const gross = Number(lineItem.unitPricePaid.value) * lineItem.quantity;
  const subtotal = Number(order.subtotal?.value ?? gross);
  const discount = Number(order.discountTotal?.value ?? 0);
  return subtotal > 0 ? gross * (1 - discount / subtotal) : 0;
}

function groupEnrollments(orders: SquarespaceOrder[]): Enrollment[] {
  const byLineItem = new Map<string, Enrollment>();
  for (const order of orders) {
    if (order.paymentState === "REFUNDED" || !order.customerEmail) continue;
    for (const lineItem of order.lineItems ?? []) {
      if (!COURSE_LINE_ITEM_TYPES.has(lineItem.lineItemType)) continue;
      const enrollment = byLineItem.get(lineItem.id) ?? { lineItem, orders: [] };
      enrollment.orders.push(order);
      byLineItem.set(lineItem.id, enrollment);
    }
  }
  for (const enrollment of byLineItem.values()) {
    enrollment.orders.sort((a, b) => a.createdOn.localeCompare(b.createdOn));
  }
  return [...byLineItem.values()];
}

async function fetchProductTags(enrollments: Enrollment[]): Promise<Map<string, string[]>> {
  const ids = new Set<string>();
  for (const { lineItem } of enrollments) {
    if (lineItem.productId && lineItem.lineItemType !== "PAYWALL_PRODUCT") ids.add(lineItem.productId);
  }
  const tags = new Map<string, string[]>();
  if (ids.size === 0) return tags;
  for (const product of await fetchProductsByIds([...ids])) tags.set(product.id, product.tags ?? []);
  return tags;
}

function addOneMonth(iso: string): Date {
  const date = new Date(iso);
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  next.setUTCHours(date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
  return next;
}

function fetchWindowStart(academicYear: string): string {
  return `${academicYear.slice(0, 4)}-03-01T00:00:00.000Z`;
}

export async function findLapsedPaymentPlans(now = new Date()): Promise<LapsedPlansReport> {
  const academicYear = ACTIVE_REGISTRATION_ACADEMIC_YEAR;
  const orders = await fetchOrders(fetchWindowStart(academicYear), now.toISOString());

  const lapsed: Omit<LapsedPlan, "firstName" | "lastName" | "phone">[] = [];
  const missingPrice = new Set<string>();

  const enrollments = groupEnrollments(orders);
  const productTags = await fetchProductTags(enrollments);

  for (const { lineItem, orders: installments } of enrollments) {
    const first = installments[0];
    const plan = lineItem.variantOptions?.find((o) => o.optionName === "Plan")?.value;
    const term = deriveTerm(lineItem.productName, plan, first.createdOn, productTags.get(lineItem.productId));
    if (term.academicYear !== academicYear) continue;

    const listPrice = getCourseListPrice(lineItem.productName, term.semester);
    if (listPrice === null) {
      if (installments.length > 1) missingPrice.add(lineItem.productName);
      continue;
    }

    const firstGross = Number(lineItem.unitPricePaid.value) * lineItem.quantity;
    const discountRatio = firstGross > 0 ? lineItemNet(first, lineItem) / firstGross : 0;
    const expectedTotal = listPrice * lineItem.quantity * discountRatio;
    const amountPaid = installments.reduce((sum, order) => sum + lineItemNet(order, lineItem), 0);
    if (amountPaid >= expectedTotal - PAID_IN_FULL_TOLERANCE) continue;

    const installmentAmount = lineItemNet(first, lineItem);
    if (installments.length === 1 && installmentAmount >= expectedTotal / 2 - PAID_IN_FULL_TOLERANCE) continue;

    const lastPaymentOn = installments[installments.length - 1].createdOn;
    const missedPaymentOn = addOneMonth(lastPaymentOn);
    if (now.getTime() < missedPaymentOn.getTime() + MISSED_AFTER_DAYS * DAY_MS) continue;
    const cancelsOn = new Date(missedPaymentOn.getTime() + CANCEL_AFTER_DAYS * DAY_MS);

    lapsed.push({
      lineItemId: lineItem.id,
      email: first.customerEmail.trim().toLowerCase(),
      productName: lineItem.productName,
      courseLabel: courseLabel(
        lineItem.productName,
        Object.fromEntries((lineItem.variantOptions ?? []).map((o) => [o.optionName, o.value])),
        term.semester,
        term.academicYear
      ),
      semester: term.semester,
      installmentsPaid: installments.length,
      installmentAmount,
      amountPaid,
      expectedTotal,
      lastPaymentOn,
      missedPaymentOn: missedPaymentOn.toISOString(),
      cancelsOn: cancelsOn.toISOString(),
      status: now < cancelsOn ? "at-risk" : "cancelled",
    });
  }

  const db = getDb();
  const emails = [...new Set(lapsed.map((p) => p.email))];
  const students = emails.length
    ? await db.getAll(...emails.map((email) => db.collection(STUDENTS_COLLECTION).doc(email)))
    : [];
  const studentByEmail = new Map(
    students.flatMap((snap) => {
      const parsed = studentRecordSchema.safeParse(snap.data());
      return parsed.success ? [[snap.id, parsed.data] as const] : [];
    })
  );

  const plans = lapsed
    .map((p) => {
      const student = studentByEmail.get(p.email);
      return {
        ...p,
        firstName: student?.firstName ?? null,
        lastName: student?.lastName ?? null,
        phone: student?.phone ?? null,
      };
    })
    .sort((a, b) =>
      a.status !== b.status
        ? (a.status === "at-risk" ? -1 : 1)
        : a.status === "at-risk"
          ? a.cancelsOn.localeCompare(b.cancelsOn)
          : b.cancelsOn.localeCompare(a.cancelsOn)
    );

  return { academicYear, plans, productsMissingListPrice: [...missingPrice].sort() };
}
