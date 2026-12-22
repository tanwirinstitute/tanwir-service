import { NextRequest, NextResponse } from "next/server";
import { reloadRequestSchema } from "@tanwir/shared/adminData";
import { errorMessage } from "@tanwir/shared/errors";
import { requireAuth } from "@/lib/auth";
import { DATASETS, isDataset, reloadDatasets, type Dataset } from "@/lib/adminData";
import { parseBody } from "@tanwir/shared/http";

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const body = await parseBody(request, reloadRequestSchema, { emptyBody: {} });
  if (!body.ok) return body.response;
  const requested = body.data.datasets ?? [...DATASETS];
  const datasets = requested.filter((d): d is Dataset => isDataset(d));
  if (datasets.length === 0) {
    return NextResponse.json({ success: false, message: "no known datasets given" }, { status: 400 });
  }
  try {
    await reloadDatasets(datasets);
    return NextResponse.json({ success: true, reloaded: datasets });
  } catch (error) {
    console.error("Failed to reload admin data:", error);
    return NextResponse.json({ success: false, message: errorMessage(error) }, { status: 500 });
  }
}
