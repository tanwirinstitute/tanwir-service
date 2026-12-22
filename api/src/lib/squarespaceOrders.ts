import { z } from "zod";
import {
  squarespaceOrderSchema,
  squarespacePaginationSchema,
  squarespaceProductsResponseSchema,
  squarespaceProfilesResponseSchema,
  squarespaceTransactionsResponseSchema,
  type SquarespaceOrder,
  type SquarespaceProduct,
  type SquarespaceProfile,
} from "@tanwir/shared/types/squarespaceOrders";
import { jsonValueSchema } from "@tanwir/shared/firestore";

const ordersPageSchema = z.object({
  result: z.array(jsonValueSchema).optional(),
  pagination: squarespacePaginationSchema.optional(),
});

function parseOrder(raw: z.infer<typeof jsonValueSchema>, context: string): SquarespaceOrder | null {
  const result = squarespaceOrderSchema.safeParse(raw);
  if (result.success) return result.data;
  console.error(`Skipping Squarespace order with an unexpected shape (${context}):`, JSON.stringify(result.error.issues.slice(0, 5)));
  return null;
}

const SQUARESPACE_BASE_URL = (process.env.SQUARESPACE_API_URL || "https://api.squarespace.com").replace(/\/+$/, "");
const SQUARESPACE_API_URL = `${SQUARESPACE_BASE_URL}/1.0`;
const SQUARESPACE_PRODUCTS_API_URL = `${SQUARESPACE_BASE_URL}/v2`;
const PRODUCTS_PER_REQUEST = 50;

export async function fetchOrders(modifiedAfter: string, modifiedBefore: string): Promise<SquarespaceOrder[]> {
  const apiKey = process.env.SQUARESPACE_API_KEY;
  if (!apiKey) {
    throw new Error("SQUARESPACE_API_KEY is not set");
  }

  const orders: SquarespaceOrder[] = [];
  let url: string | null =
    `${SQUARESPACE_API_URL}/commerce/orders?modifiedAfter=${encodeURIComponent(modifiedAfter)}&modifiedBefore=${encodeURIComponent(modifiedBefore)}`;

  while (url) {
    const response: Response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`Squarespace API responded ${response.status}: ${body}`);
    }

    const data = ordersPageSchema.parse(await response.json());
    for (const raw of data.result ?? []) {
      const order = parseOrder(raw, "orders list");
      if (order) orders.push(order);
    }

    url = data.pagination?.hasNextPage ? data.pagination.nextPageUrl ?? null : null;
  }

  const listed = new Set(orders.map((order) => order.id));
  for (const orderId of await fetchTransactionOrderIds(modifiedAfter, modifiedBefore, apiKey)) {
    if (listed.has(orderId)) continue;
    const order = await fetchOrderById(orderId, apiKey);
    if (order) {
      orders.push(order);
      listed.add(orderId);
    }
  }

  return orders;
}

async function fetchTransactionOrderIds(modifiedAfter: string, modifiedBefore: string, apiKey: string): Promise<string[]> {
  const ids = new Set<string>();
  let url: string | null =
    `${SQUARESPACE_API_URL}/commerce/transactions?modifiedAfter=${encodeURIComponent(modifiedAfter)}&modifiedBefore=${encodeURIComponent(modifiedBefore)}`;

  while (url) {
    const response: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(`Squarespace Transactions API responded ${response.status}; partially paid orders will be missed: ${body}`);
      return [];
    }
    const data = squarespaceTransactionsResponseSchema.parse(await response.json());
    for (const transaction of data.documents ?? []) {
      if (transaction.salesOrderId && !transaction.voided) ids.add(transaction.salesOrderId);
    }
    url = data.pagination?.hasNextPage ? data.pagination.nextPageUrl ?? null : null;
  }

  return [...ids];
}

async function fetchOrderById(orderId: string, apiKey: string): Promise<SquarespaceOrder | null> {
  const response = await fetch(`${SQUARESPACE_API_URL}/commerce/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Squarespace API responded ${response.status} for order ${orderId}: ${body}`);
  }
  return parseOrder(jsonValueSchema.parse(await response.json()), `order ${orderId}`);
}

export async function fetchProfileByEmail(email: string): Promise<SquarespaceProfile | null> {
  const apiKey = process.env.SQUARESPACE_API_KEY;
  if (!apiKey) {
    throw new Error("SQUARESPACE_API_KEY is not set");
  }

  const url = `${SQUARESPACE_API_URL}/profiles?filter=${encodeURIComponent(`email,${email}`)}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Squarespace Profiles API responded ${response.status}: ${body}`);
  }

  const data = squarespaceProfilesResponseSchema.parse(await response.json());
  const profiles = data.profiles ?? [];

  return (
    profiles.find((p) => p.hasAccount && (p.firstName || p.lastName)) ??
    profiles.find((p) => p.firstName || p.lastName) ??
    profiles[0] ??
    null
  );
}

async function fetchProductsRequest(ids: string[], apiKey: string): Promise<SquarespaceProduct[] | null> {
  const url = `${SQUARESPACE_PRODUCTS_API_URL}/commerce/products/${ids.map(encodeURIComponent).join(",")}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Squarespace Products API responded ${response.status}: ${body}`);
  }

  const data = squarespaceProductsResponseSchema.parse(await response.json());
  return data.products ?? [];
}

export async function fetchProductsByIds(ids: string[]): Promise<SquarespaceProduct[]> {
  const apiKey = process.env.SQUARESPACE_API_KEY;
  if (!apiKey) {
    throw new Error("SQUARESPACE_API_KEY is not set");
  }

  const products: SquarespaceProduct[] = [];
  for (let i = 0; i < ids.length; i += PRODUCTS_PER_REQUEST) {
    const batch = ids.slice(i, i + PRODUCTS_PER_REQUEST);
    const result = await fetchProductsRequest(batch, apiKey);
    if (result) {
      products.push(...result);
      continue;
    }
    for (const id of batch) {
      products.push(...((await fetchProductsRequest([id], apiKey)) ?? []));
    }
  }

  return products;
}
