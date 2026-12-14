import type {
  SquarespaceOrder,
  SquarespaceOrdersResponse,
  SquarespaceProduct,
  SquarespaceProductsResponse,
  SquarespaceProfile,
  SquarespaceProfilesResponse,
} from "@tanwir/shared/types/squarespaceOrders";

// Same unversioned base URL and key as the Discounts API (lib/squarespace.ts).
// Orders/Profiles are served under /1.0; Products only under /v2.
const SQUARESPACE_BASE_URL = (process.env.SQUARESPACE_API_URL || "https://api.squarespace.com").replace(/\/+$/, "");
const SQUARESPACE_API_URL = `${SQUARESPACE_BASE_URL}/1.0`;
const SQUARESPACE_PRODUCTS_API_URL = `${SQUARESPACE_BASE_URL}/v2`;
const PRODUCTS_PER_REQUEST = 50;

/**
 * Fetches every order modified in [modifiedAfter, modifiedBefore), following
 * pagination cursors. Squarespace ignores modifiedAfter/modifiedBefore once a
 * cursor is present (the cursor already encodes the original range), so only
 * the first request includes them.
 */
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

    const data: SquarespaceOrdersResponse = await response.json();
    orders.push(...(data.result ?? []));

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

/**
 * Order ids behind every payment in the window, from the Transactions API.
 * The Orders list leaves out PARTIALLY_PAID orders (confirmed Dec 2026: none
 * in 877 listed orders, while #1730, a Spring Taqwa for Teens order paid
 * $125 of $250 up front, could only be fetched by id), so fetchOrders
 * fetches any order seen here but missing from the list. Needs the
 * "Transactions" read permission; without it this logs and returns nothing,
 * so the sync keeps working on listed orders alone.
 */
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
    const data = (await response.json()) as {
      documents?: Array<{ salesOrderId?: string | null; voided?: boolean }>;
      pagination?: { hasNextPage?: boolean; nextPageUrl?: string | null };
    };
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
  return (await response.json()) as SquarespaceOrder;
}

/**
 * Looks up the Squarespace customer *account* for an email via the Profiles
 * API. Returns null when no profile matches (e.g. the email only ever appears
 * on guest-checkout orders). The API matches email case-insensitively but
 * exact-match on the local part, so pass the address as it appears on the
 * order. Requires the API key to carry the "Profiles" permission — a key
 * without it gets a 403 here, which we surface loudly rather than silently
 * falling back to billing names.
 */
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

  const data: SquarespaceProfilesResponse = await response.json();
  const profiles = data.profiles ?? [];

  // The email filter can still return more than one profile (Squarespace has
  // historically allowed duplicate profiles for the same address). Prefer one
  // that actually has a login, then one with a usable name.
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

  const data: SquarespaceProductsResponse = await response.json();
  return data.products ?? [];
}

/**
 * Looks up products by id (up to 50 per request). Products that no longer
 * exist — e.g. last year's deleted "Annual Arafat Program" listing, still
 * referenced by old orders — are simply absent from the result. Squarespace
 * 404s a whole batch when any one id is missing, so a 404'd batch is retried
 * id-by-id to salvage the rest. Requires the API key to carry the "Products"
 * permission; a 403 is surfaced loudly, same as fetchProfileByEmail.
 */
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
