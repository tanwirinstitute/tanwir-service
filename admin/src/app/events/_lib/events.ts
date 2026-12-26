import type { DatasetRow } from "@/lib/adminDataClient";
import { groupBy, matchesQuery } from "@/lib/collections";
import type { CsvValue } from "@/lib/csv";
import { fileSlug } from "@/lib/download";
import { formatDate } from "@/lib/format";

export type Registration = DatasetRow<"eventRegistrations">;

export interface EventGroup {
  key: string;
  productName: string;
  year: string;
  firstRegisteredOn: string;
  registrations: Registration[];
  totalAttending: number;
}

export function eventKey(registration: Registration): string {
  return `${registration.productName.trim()}::${registration.registeredOn.slice(0, 4)}`;
}

export function groupEvents(registrations: readonly Registration[]): EventGroup[] {
  return Array.from(groupBy(registrations, eventKey), ([key, group]) => ({
    key,
    productName: group[0].productName.trim(),
    year: group[0].registeredOn.slice(0, 4),
    firstRegisteredOn: group.reduce((min, r) => (r.registeredOn < min ? r.registeredOn : min), group[0].registeredOn),
    registrations: group,
    totalAttending: group.reduce((sum, r) => sum + r.attending, 0),
  })).sort((a, b) => b.firstRegisteredOn.localeCompare(a.firstRegisteredOn));
}

export function eventLabel(event: EventGroup): string {
  return `${event.productName} (${event.year}) — ${event.registrations.length}`;
}

export function filterRegistrations(event: EventGroup | null, query: string): Registration[] {
  if (!event) return [];
  return event.registrations
    .filter((r) => matchesQuery(query, r.name, r.email, r.phone, r.orderNumber))
    .sort((a, b) => a.registeredOn.localeCompare(b.registeredOn));
}

export const REGISTRANT_CSV_HEADER = ["Name", "Email", "Phone", "Attending", "Registered", "Order #"] as const;

export function registrantCsvRows(rows: readonly Registration[]): CsvValue[][] {
  return rows.map((r) => [r.name, r.email, r.phone, r.attending, formatDate(r.registeredOn), r.orderNumber]);
}

export function registrantCsvFilename(event: EventGroup): string {
  return `${fileSlug(`${event.productName}-${event.year}`)}-registrants.csv`;
}
