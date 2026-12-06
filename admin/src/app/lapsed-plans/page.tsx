import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/session";
import { callTanwirApi } from "@/server/tanwirApi";
import type { LapsedPlansReport } from "@tanwir/shared/types/lapsedPlans";
import LapsedPlansClient from "./LapsedPlansClient";

// Reads the session cookie, so it can never be statically cached.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tanwir Institute - Lapsed Payment Plans",
  description: "Missed plan payments: reach out within 15 days, or fix cancelled plans",
};

/**
 * Rendered on the server from the api's /api/lapsed-plans, which builds the
 * report live from the Squarespace Orders API (courseSync only stores an
 * enrollment's first installment, so the full payment history isn't cached).
 */
export default async function LapsedPlansPage() {
  const session = await verifySession();
  if (!session) {
    redirect("/login?next=/lapsed-plans");
  }

  let report: LapsedPlansReport | null = null;
  let error: string | null = null;
  try {
    ({ report } = await callTanwirApi<{ report: LapsedPlansReport }>("/api/lapsed-plans"));
  } catch (err) {
    console.error("Failed to build lapsed payment plans report:", err);
    error = (err as Error).message;
  }

  return <LapsedPlansClient report={report} error={error} />;
}
