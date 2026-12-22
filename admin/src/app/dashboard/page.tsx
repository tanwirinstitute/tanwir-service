import { redirect } from "next/navigation";
import { verifySession } from "@/lib/session";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await verifySession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  return <DashboardClient />;
}
