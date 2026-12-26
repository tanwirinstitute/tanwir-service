"use client";

import { PageError, PageShell, PageSkeleton } from "@/components/page";
import { ContactFilters } from "./_components/ContactFilters";
import { ContactStats } from "./_components/ContactStats";
import { ContactsTable } from "./_components/ContactsTable";
import { useContacts } from "./_lib/useContacts";

export default function ContactsClient() {
  const view = useContacts();

  if (view.loadError) {
    return <PageError title="Couldn't load contacts" message={view.loadError} onSignIn={view.signOutAndRedirect} />;
  }
  if (view.loading) return <PageSkeleton stats={4} />;

  return (
    <PageShell title="Contacts" subtitle="Consolidated contact warehouse across every source system">
      <ContactStats
        totalCount={view.totalCount}
        sourceCounts={view.sourceCounts}
        sourceFilter={view.sourceFilter}
        onShowAll={view.showAll}
        onToggleSource={view.toggleSource}
      />
      <ContactFilters query={view.query} onQueryChange={view.setQuery} />
      <ContactsTable rows={view.rows} filtersActive={view.filtersActive} />
    </PageShell>
  );
}
