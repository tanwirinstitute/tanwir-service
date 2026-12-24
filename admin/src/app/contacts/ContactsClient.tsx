"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Timestamp } from "firebase/firestore";
import { useAdminDataset } from "@/lib/adminDataClient";
import { useAdminSession } from "@/lib/adminSession";
import {
  Button,
  EmptyState,
  ErrorState,
  FilterBar,
  IconUsers,
  SearchInput,
  StatCard,
  StatGrid,
  Table,
  TableCard,
} from "@/components/ui";
import SignOutButton from "../SignOutButton";
import type { ContactRecord, ContactSource } from "@tanwir/shared/types/contact";

type ContactWithId = ContactRecord & { id: string };
type SourceFilter = "all" | ContactSource;

const SOURCE_LABELS: Record<ContactSource, string> = {
  student: "Student",
  student_legacy: "Student (legacy)",
  mailchimp: "Mailchimp",
  event: "Event",
  donor: "Donor",
};

const SOURCE_ORDER: ContactSource[] = ["student", "student_legacy", "mailchimp", "event", "donor"];

function initials(contact: { firstName: string | null; lastName: string | null; email: string }): string {
  const first = contact.firstName?.trim()?.[0];
  const last = contact.lastName?.trim()?.[0];
  const combined = [first, last].filter(Boolean).join("");
  return (combined || contact.email[0] || "?").toUpperCase();
}

function lastSyncedAt(contact: ContactRecord): string | null {
  const dates = contact.sources
    .map((entry) => (entry.syncedAt instanceof Timestamp ? entry.syncedAt.toDate() : null))
    .filter((date): date is Date => date !== null);
  if (dates.length === 0) return null;
  const latest = new Date(Math.max(...dates.map((date) => date.getTime())));
  return latest.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function ContactsSkeleton() {
  return (
    <main className="dashboard-shell">
      <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
      <div className="skel skel-title" />
      <div className="skel skel-subtitle" />
      <div className="stat-grid">
        {Array.from({ length: 4 }).map((_, i) => (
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

export default function ContactsClient() {
  const { signedIn, signOutAndRedirect } = useAdminSession("/contacts");
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");

  const contactsData = useAdminDataset("contacts", signedIn);

  const dataError = contactsData.error;
  const sessionLost = dataError?.status === 401 || dataError?.status === 403;
  const authError = dataError && !sessionLost ? dataError.message : null;

  const contacts = useMemo(
    () => new Map<string, ContactRecord>((contactsData.rows ?? []).map(({ id, ...row }) => [id, row as ContactRecord])),
    [contactsData.rows]
  );

  const sourceCounts = useMemo(() => {
    const counts = new Map<ContactSource, number>();
    contacts.forEach((contact) => {
      const seen = new Set(contact.sources.map((entry) => entry.source));
      seen.forEach((source) => counts.set(source, (counts.get(source) ?? 0) + 1));
    });
    return counts;
  }, [contacts]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();

    const all: ContactWithId[] = Array.from(contacts.entries()).map(([id, contact]) => ({ id, ...contact }));

    return all
      .filter((contact) => sourceFilter === "all" || contact.sources.some((entry) => entry.source === sourceFilter))
      .filter((contact) => {
        if (!q) return true;
        return [contact.email, contact.firstName, contact.lastName, contact.phone]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  }, [contacts, query, sourceFilter]);

  if (authError) {
    return (
      <main className="dashboard-shell">
        <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
        <ErrorState
          title="Couldn't load contacts"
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

  if (!signedIn || contactsData.rows === null) {
    return <ContactsSkeleton />;
  }

  const filtersActive = query.trim() !== "" || sourceFilter !== "all";

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link href="/" className="brand brand-link">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo" priority />
          <div>
            <h1>Contacts</h1>
            <p className="dashboard-subtitle">Consolidated contact warehouse across every source system</p>
          </div>
        </Link>
        <div className="dashboard-header-actions">
          <SignOutButton />
        </div>
      </header>

      <StatGrid>
        <StatCard
          icon={<IconUsers className="stat-icon-svg" />}
          label="All contacts"
          value={contacts.size}
          onClick={() => setSourceFilter("all")}
          active={sourceFilter === "all"}
        />
        {SOURCE_ORDER.map((source) => (
          <StatCard
            key={source}
            icon={<IconUsers className="stat-icon-svg" />}
            label={SOURCE_LABELS[source]}
            value={sourceCounts.get(source) ?? 0}
            onClick={() => setSourceFilter(sourceFilter === source ? "all" : source)}
            active={sourceFilter === source}
          />
        ))}
      </StatGrid>

      <FilterBar>
        <SearchInput
          autoFocus
          placeholder="Search by name, email, or phone…"
          value={query}
          onValueChange={setQuery}
        />
      </FilterBar>

      <TableCard>
        {rows.length > 0 && (
          <Table>
            <thead>
              <tr>
                <th>Contact</th>
                <th>Phone</th>
                <th>Sources</th>
                <th>Last synced</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((contact) => (
                <tr key={contact.id} className="student-tr">
                  <td className="col-student">
                    <div className="student-identity">
                      <span className="avatar" aria-hidden="true">
                        {initials(contact)}
                      </span>
                      <div>
                        <div className="student-name">
                          {[contact.firstName, contact.lastName].filter(Boolean).join(" ") || contact.email}
                        </div>
                        <div className="student-email">{contact.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="col-phone" data-label="Phone">
                    {contact.phone || "—"}
                  </td>
                  <td data-label="Sources">
                    <div className="source-chip-list">
                      {contact.sources.map((entry) => (
                        <span key={entry.source} className="source-chip">
                          {SOURCE_LABELS[entry.source]}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-label="Last synced">{lastSyncedAt(contact) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {rows.length === 0 && (
          <EmptyState title="No contacts match">
            {filtersActive ? "Try adjusting your search or filters." : "No contacts have been synced yet."}
          </EmptyState>
        )}
      </TableCard>
    </main>
  );
}
