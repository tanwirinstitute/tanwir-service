import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/session";
import { callTanwirApi } from "@/server/tanwirApi";
import { lapsedPlansReportSchema, type LapsedPlansReport } from "@tanwir/shared/types/lapsedPlans";
import LapsedPlansClient from "./LapsedPlansClient";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";

const lapsedPlansResponseSchema = z.object({ report: lapsedPlansReportSchema });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tanwir Institute - Lapsed Payment Plans",
  description: "Missed plan payments: reach out within 15 days, or fix cancelled plans",
};

export default async function LapsedPlansPage() {
  const session = await verifySession();
  if (!session) {
    redirect("/login?next=/lapsed-plans");
  }

  let report: LapsedPlansReport | null = null;
  let error: string | null = null;
  try {
    ({ report } = await callTanwirApi("/api/lapsed-plans", lapsedPlansResponseSchema));
  } catch (err) {
    console.error("Failed to build lapsed payment plans report:", err);
    error = errorMessage(err);
  }

  return <LapsedPlansClient report={report} error={error} />;
}
