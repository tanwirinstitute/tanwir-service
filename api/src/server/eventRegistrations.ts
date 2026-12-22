import { FieldValue, type WithFieldValue } from "firebase-admin/firestore";
import { fetchProductsByIds } from "@/lib/squarespaceOrders";
import type { SquarespaceFormSubmissionField, SquarespaceLineItem, SquarespaceOrder } from "@tanwir/shared/types/squarespaceOrders";
import type { EventRegistrationRecord } from "@tanwir/shared/types/event";

export const EVENT_REGISTRATIONS_COLLECTION = "eventRegistrations";

const EVENT_PRODUCT_TAG = "events";

const LEGACY_EVENT_PRODUCT_NAMES = new Set(["Commemoration of the Battle of Badr", "Annual Arafat Program"]);

const UNTAGGABLE_LINE_ITEM_TYPES = new Set(["PAYWALL_PRODUCT"]);

export type EventMatch = EventRegistrationRecord["matchedBy"] | null;

export function createEventClassifier() {
  const taggedProductIds = new Set<string>();
  const tagsByProductId = new Map<string, string[]>();

  return {
    async prime(orders: SquarespaceOrder[]): Promise<void> {
      const ids = new Set<string>();
      for (const order of orders) {
        for (const li of order.lineItems ?? []) {
          if (li.productId && !UNTAGGABLE_LINE_ITEM_TYPES.has(li.lineItemType)) {
            ids.add(li.productId);
          }
        }
      }
      if (ids.size === 0) return;

      const products = await fetchProductsByIds([...ids]);
      for (const product of products) {
        tagsByProductId.set(product.id, product.tags ?? []);
        if ((product.tags ?? []).some((tag) => tag.trim().toLowerCase() === EVENT_PRODUCT_TAG)) {
          taggedProductIds.add(product.id);
        }
      }
    },

    match(lineItem: SquarespaceLineItem): EventMatch {
      if (taggedProductIds.has(lineItem.productId)) return "tag";
      if (LEGACY_EVENT_PRODUCT_NAMES.has(lineItem.productName?.trim())) return "legacy";
      return null;
    },

    productTags(productId: string): string[] {
      return tagsByProductId.get(productId) ?? [];
    },
  };
}

function findField(fields: SquarespaceFormSubmissionField[], pattern: RegExp): string | null {
  return fields.find((f) => pattern.test(f.label ?? ""))?.value?.trim() || null;
}

const PHONE_LABEL_PATTERN = /phone|mobile|\bcell\b|contact number|whatsapp/i;

function findPhone(fields: SquarespaceFormSubmissionField[]): string | null {
  const field = fields.find(
    (f) => PHONE_LABEL_PATTERN.test(f.label ?? "") && (f.value ?? "").replace(/\D/g, "").length >= 7
  );
  return field?.value.trim() || null;
}

export function buildEventRegistration(
  order: SquarespaceOrder,
  lineItem: SquarespaceLineItem,
  matchedBy: NonNullable<EventMatch>
): WithFieldValue<EventRegistrationRecord> {
  const fields = [...(lineItem.customizations ?? []), ...(order.formSubmission ?? [])];

  const billingName = [order.billingAddress?.firstName, order.billingAddress?.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  const attendingAnswer = findField(fields, /how many.*attending/i);
  const attendingParsed = attendingAnswer ? parseInt(attendingAnswer.match(/\d+/)?.[0] ?? "", 10) : NaN;

  const formResponses: Record<string, string> = {};
  fields.forEach((field, index) => {
    const key = field.label || `Response ${index + 1}`;
    if (!(key in formResponses)) formResponses[key] = field.value;
  });

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    lineItemId: lineItem.id,
    productId: lineItem.productId,
    productName: lineItem.productName,
    lineItemType: lineItem.lineItemType,
    quantity: lineItem.quantity,
    pricePaid: lineItem.unitPricePaid,
    registeredOn: order.createdOn,
    name: findField(fields, /^(full )?name$/i) || billingName || null,
    email: (findField(fields, /^e-?mail( address)?$/i) || order.customerEmail || "").trim(),
    phone: findPhone(fields) || order.billingAddress?.phone?.trim() || null,
    attending: Number.isFinite(attendingParsed) && attendingParsed > 0 ? attendingParsed : lineItem.quantity,
    matchedBy,
    formResponses,
    syncedAt: FieldValue.serverTimestamp(),
  };
}
