import { NextRequest } from "next/server";
import { proxyToTanwirApi } from "@/server/dataProxy";

export const dynamic = "force-dynamic";

/** GET /api/data/{dataset}: a cached admin dataset from the api service. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ dataset: string }> }) {
  const { dataset } = await params;
  return proxyToTanwirApi(`/api/admin-data/${encodeURIComponent(dataset)}`);
}
