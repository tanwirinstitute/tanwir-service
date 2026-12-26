"use client";

import { PageError, PageShell, PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui";
import { EventFilters } from "./_components/EventFilters";
import { EventStats } from "./_components/EventStats";
import { RegistrantsTable } from "./_components/RegistrantsTable";
import { useEvents } from "./_lib/useEvents";

export default function EventsClient() {
  const view = useEvents();

  if (view.loadError) {
    return (
      <PageError title="Couldn't load event registrations" message={view.loadError} onSignIn={view.signOutAndRedirect} />
    );
  }
  if (view.loading) return <PageSkeleton stats={3} />;

  return (
    <PageShell
      title="Event Registration"
      subtitle="Registrants for Tanwir events"
      actions={
        <Button
          onClick={view.exportCsv}
          disabled={view.rows.length === 0}
          title="Exports the registrants currently shown below as a CSV"
        >
          Export CSV
        </Button>
      }
    >
      {view.activeEvent && <EventStats event={view.activeEvent} />}
      <EventFilters
        query={view.query}
        onQueryChange={view.setQuery}
        events={view.events}
        activeKey={view.activeEvent?.key ?? ""}
        onEventChange={view.selectEvent}
      />
      <RegistrantsTable rows={view.rows} hasEvents={view.events.length > 0} />
    </PageShell>
  );
}
