"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { PageError, PageShell, PageSkeleton } from "@/components/page";
import { DashboardFilters } from "./_components/DashboardFilters";
import { DashboardStats } from "./_components/DashboardStats";
import { RegistrationsTable } from "./_components/RegistrationsTable";
import { useDashboard } from "./_lib/useDashboard";

export default function DashboardClient() {
  const dashboard = useDashboard();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (dashboard.error) {
    return (
      <PageError title="Couldn't load the dashboard" message={dashboard.error} onSignIn={dashboard.signOutAndRedirect} />
    );
  }
  if (dashboard.loading) return <PageSkeleton />;

  const { rows, filters } = dashboard;

  return (
    <PageShell
      title="Registrations"
      subtitle="Track course registrations and materials pickup"
      actions={
        <Button
          onClick={dashboard.exportAttendance}
          loading={dashboard.exporting}
          disabled={rows.length === 0}
          title="Exports the students/courses currently shown below, one attendance tab per course session"
        >
          {dashboard.exporting ? "Exporting…" : "Export attendance"}
        </Button>
      }
    >
      <DashboardStats
        studentCount={rows.length}
        stats={dashboard.stats}
        status={filters.status}
        onToggleStatus={dashboard.filterActions.toggleStatus}
      />
      <DashboardFilters filters={filters} options={dashboard.options} actions={dashboard.filterActions} />
      <RegistrationsTable
        rows={rows}
        filtersActive={dashboard.filtersActive}
        expandedId={expandedId}
        onToggleExpanded={(id) => setExpandedId(expandedId === id ? null : id)}
        pending={dashboard.pending}
        onTogglePickup={dashboard.togglePickup}
      />
    </PageShell>
  );
}
