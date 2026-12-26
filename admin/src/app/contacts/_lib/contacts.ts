import { CONTACT_SOURCES, type ContactSource } from "@tanwir/shared/types/contact";
import type { DatasetRow } from "@/lib/adminDataClient";
import { matchesQuery } from "@/lib/collections";
import { formatDate } from "@/lib/format";

export type Contact = DatasetRow<"contacts">;
export type SourceFilter = "all" | ContactSource;

export const SOURCE_LABELS: Record<ContactSource, string> = {
  student: "Student",
  student_legacy: "Student (legacy)",
  mailchimp: "Mailchimp",
  event: "Event",
  donor: "Donor",
};

export const SOURCE_ORDER: readonly ContactSource[] = CONTACT_SOURCES;

export const SOURCE_FILTERS: readonly SourceFilter[] = ["all", ...CONTACT_SOURCES];

export function countBySource(contacts: readonly Contact[]): Map<ContactSource, number> {
  const counts = new Map<ContactSource, number>();
  for (const contact of contacts) {
    for (const source of new Set(contact.sources.map((entry) => entry.source))) {
      counts.set(source, (counts.get(source) ?? 0) + 1);
    }
  }
  return counts;
}

export function filterContacts(contacts: readonly Contact[], query: string, source: SourceFilter): Contact[] {
  return contacts
    .filter((contact) => source === "all" || contact.sources.some((entry) => entry.source === source))
    .filter((contact) => matchesQuery(query, contact.email, contact.firstName, contact.lastName, contact.phone))
    .sort((a, b) => a.email.localeCompare(b.email));
}

export function lastSyncedAt(contact: Contact): string | null {
  if (contact.sources.length === 0) return null;
  return formatDate(Math.max(...contact.sources.map((entry) => entry.syncedAt.toMillis())));
}
