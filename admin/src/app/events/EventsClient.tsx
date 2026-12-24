"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAdminDataset } from "@/lib/adminDataClient";
import { useAdminSession } from "@/lib/adminSession";
import {
  Button,
  EmptyState,
  ErrorState,
  FilterBar,
  IconUsers,
  SearchInput,
  Select,
  StatCard,
  StatGrid,
  Table,
  TableCard,
  type IconProps,
} from "@/components/ui";
import SignOutButton from "../SignOutButton";
import { downloadBlob } from "../dashboard/exportAttendance";
import type { EventRegistrationRecord } from "@tanwir/shared/types/event";

type RegistrationWithId = EventRegistrationRecord & { id: string };

interface EventGroup {
  key: string;
  productName: string;
  year: string;
  firstRegisteredOn: string;
  registrations: RegistrationWithId[];
}

function eventKey(registration: EventRegistrationRecord): string {
  return `${registration.productName.trim()}::${registration.registeredOn.slice(0, 4)}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function initials(registration: { name: string | null; email: string }): string {
  const parts = (registration.name ?? "").trim().split(/\s+/).filter(Boolean);
  const combined = [parts[0]?.[0], parts.length > 1 ? parts[parts.length - 1][0] : undefined].filter(Boolean).join("");
  return (combined || registration.email[0] || "?").toUpperCase();
}

function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function IconTicket({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z" />
      <line x1="14" y1="7" x2="14" y2="17" strokeDasharray="1.5 2" />
    </svg>
  );
}

function IconCalendar({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <line x1="3.5" y1="10" x2="20.5" y2="10" />
      <line x1="8" y1="3" x2="8" y2="7" />
      <line x1="16" y1="3" x2="16" y2="7" />
    </svg>
  );
}

function EventsSkeleton() {
  return (
    <main className="dashboard-shell">
      <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
      <div className="skel skel-title" />
      <div className="skel skel-subtitle" />
      <div className="stat-grid">
        {Array.from({ length: 3 }).map((_, i) => (
          <div className="skel skel-stat" key={i} />
        ))}
      </div>
      <div className="skel skel-filterbar" />
      <div className="table-wrap">
        {Array.from({ length: 6 }).map((_, i) => (
          <div className="skel-row" key={i}>
            <div className="skel skel-avatar" />
            <div className="skel-row-lines">
              <div className="skel skel-line-short" />
              <div className="skel skel-line-long" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export default function EventsClient() {
  const { signedIn, signOutAndRedirect } = useAdminSession("/events");
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const registrationsData = useAdminDataset("eventRegistrations", signedIn);

  const dataError = registrationsData.error;
  const sessionLost = dataError?.status === 401 || dataError?.status === 403;
  const authError = dataError && !sessionLost ? dataError.message : null;

  const registrations = useMemo(
    () => new Map<string, EventRegistrationRecord>((registrationsData.rows ?? []).map(({ id, ...row }) => [id, row as EventRegistrationRecord])),
    [registrationsData.rows]
  );

  const events = useMemo(() => {
    const groups = new Map<string, EventGroup>();
    registrations.forEach((registration, id) => {
      const key = eventKey(registration);
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          productName: registration.productName.trim(),
          year: registration.registeredOn.slice(0, 4),
          firstRegisteredOn: registration.registeredOn,
          registrations: [],
        };
        groups.set(key, group);
      }
      group.registrations.push({ id, ...registration });
      if (registration.registeredOn < group.firstRegisteredOn) {
        group.firstRegisteredOn = registration.registeredOn;
      }
    });
    return Array.from(groups.values()).sort((a, b) => b.firstRegisteredOn.localeCompare(a.firstRegisteredOn));
  }, [registrations]);

  const activeEvent = events.find((event) => event.key === selectedEvent) ?? events[0] ?? null;

  const rows = useMemo(() => {
    if (!activeEvent) return [];
    const q = query.trim().toLowerCase();
    return activeEvent.registrations
      .filter((registration) => {
        if (!q) return true;
        return [registration.name, registration.email, registration.phone, registration.orderNumber]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.registeredOn.localeCompare(b.registeredOn));
  }, [activeEvent, query]);

  const totalAttending = activeEvent?.registrations.reduce((sum, registration) => sum + registration.attending, 0) ?? 0;

  const handleExport = useCallback(() => {
    if (!activeEvent) return;
    const header = ["Name", "Email", "Phone", "Attending", "Registered", "Order #"];
    const lines = rows.map((registration) =>
      [
        registration.name,
        registration.email,
        registration.phone,
        registration.attending,
        formatDate(registration.registeredOn),
        registration.orderNumber,
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const slug = `${activeEvent.productName}-${activeEvent.year}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${slug}-registrants.csv`);
  }, [activeEvent, rows]);

  if (authError) {
    return (
      <main className="dashboard-shell">
        <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
        <ErrorState
          title="Couldn't load event registrations"
          action={
            <Button block onClick={signOutAndRedirect}>
              Back to sign in
            </Button>
          }
        >
          {authError}
        </ErrorState>
      </main>
    );
  }

  if (!signedIn || registrationsData.rows === null) {
    return <EventsSkeleton />;
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link href="/" className="brand brand-link">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo" priority />
          <div>
            <h1>Event Registration</h1>
            <p className="dashboard-subtitle">Registrants for Tanwir events</p>
          </div>
        </Link>
        <div className="dashboard-header-actions">
          <Button
            onClick={handleExport}
            disabled={rows.length === 0}
            title="Exports the registrants currently shown below as a CSV"
          >
            Export CSV
          </Button>
          <SignOutButton />
        </div>
      </header>

      {activeEvent && (
        <StatGrid>
          <StatCard icon={<IconTicket className="stat-icon-svg" />} label="Registrations" value={activeEvent.registrations.length} />
          <StatCard icon={<IconUsers className="stat-icon-svg" />} label="Total attending" value={totalAttending} />
          <StatCard
            icon={<IconCalendar className="stat-icon-svg" />}
            label="Registration opened"
            value={formatDate(activeEvent.firstRegisteredOn)}
          />
        </StatGrid>
      )}

      <FilterBar>
        <SearchInput
          placeholder="Search by name, email, phone, or order #…"
          value={query}
          onValueChange={setQuery}
        />
        <Select
          label="Event"
          value={activeEvent?.key ?? ""}
          onValueChange={setSelectedEvent}
          disabled={events.length === 0}
          options={events.map((event) => ({
            value: event.key,
            label: `${event.productName} (${event.year}) — ${event.registrations.length}`,
          }))}
        />
      </FilterBar>

      <TableCard>
        {rows.length > 0 && (
          <Table>
              <thead>
                <tr>
                  <th>Registrant</th>
                  <th>Phone</th>
                  <th>Attending</th>
                  <th>Registered</th>
                  <th>Order #</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((registration) => (
                  <tr key={registration.id} className="student-tr">
                    <td className="col-student">
                      <div className="student-identity">
                        <span className="avatar" aria-hidden="true">
                          {initials(registration)}
                        </span>
                        <div>
                          <div className="student-name">{registration.name || registration.email}</div>
                          <div className="student-email">{registration.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="col-phone" data-label="Phone">
                      {registration.phone || "—"}
                    </td>
                    <td data-label="Attending">{registration.attending}</td>
                    <td data-label="Registered">{formatDate(registration.registeredOn)}</td>
                    <td data-label="Order #">{registration.orderNumber}</td>
                  </tr>
                ))}
              </tbody>
          </Table>
        )}

        {rows.length === 0 && (
          <EmptyState title={events.length === 0 ? "No event registrations yet" : "No registrants match"}>
            {events.length === 0
              ? "Registrations appear here once the Squarespace sync picks up orders for products tagged “events”."
              : "Try adjusting your search."}
          </EmptyState>
        )}
      </TableCard>
    </main>
  );
}
