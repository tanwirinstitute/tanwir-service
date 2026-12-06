import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";
import { findLapsedPaymentPlans } from "@/server/lapsedPlans";

export const dynamic = "force-dynamic";

/**
 * GET /api/lapsed-plans: enrollments that missed a payment-plan installment.
 * Built live from the Squarespace Orders API (course records only keep an
 * enrollment's first installment), so it's slow-ish and never cached.
 */
export async function GET(request: NextRequest) {
  const caller = await authenticate(request);
  if (caller instanceof NextResponse) return caller;
  try {
    return NextResponse.json({ success: true, report: await findLapsedPaymentPlans() });
  } catch (error) {
    console.error("Failed to build lapsed payment plans report:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
