import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/session";
import { callTanwirApi } from "@/server/tanwirApi";
import { courseCatalogEntrySchema, eventCatalogEntrySchema, sectionCatalogEntrySchema } from "@tanwir/shared/types/email";
import EmailConsoleClient from "./EmailConsoleClient";
import { z } from "zod";

const catalogResponseSchema = z.object({
  courses: z.array(courseCatalogEntrySchema),
  sections: z.array(sectionCatalogEntrySchema),
  events: z.array(eventCatalogEntrySchema),
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tanwir Institute - Email Console",
  description: "Compose and send email to students",
};

export default async function EmailConsolePage() {
  const session = await verifySession();
  if (!session) {
    redirect("/login?next=/email");
  }

  const { courses, sections, events } = await callTanwirApi("/api/email/catalog", catalogResponseSchema);

  return <EmailConsoleClient adminEmail={session.email} courses={courses} sections={sections} events={events} />;
}
