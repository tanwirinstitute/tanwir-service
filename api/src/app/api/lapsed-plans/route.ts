import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";
import { findLapsedPaymentPlans } from "@/server/lapsedPlans";
import { errorMessage } from "@tanwir/shared/errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;
  try {
    return NextResponse.json({ success: true, report: await findLapsedPaymentPlans() });
  } catch (error) {
    console.error("Failed to build lapsed payment plans report:", error);
    return NextResponse.json({ success: false, message: errorMessage(error) }, { status: 500 });
  }
}
