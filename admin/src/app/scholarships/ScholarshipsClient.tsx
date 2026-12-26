"use client";

import { PageError, PageShell, PageSkeleton } from "@/components/page";
import { formatDate } from "@/lib/format";
import ScholarshipEditDialog from "./_components/ScholarshipEditDialog";
import ScholarshipFilters from "./_components/ScholarshipFilters";
import ScholarshipStats from "./_components/ScholarshipStats";
import ScholarshipTable from "./_components/ScholarshipTable";
import { SCHOLARSHIP_CUTOFF_ISO } from "./_lib/scholarshipMatching";
import { useScholarships } from "./_lib/useScholarships";

export default function ScholarshipsClient() {
  const view = useScholarships();

  if (view.loadError) {
    return <PageError title="Couldn't load scholarships" message={view.loadError} onSignIn={view.signOutAndRedirect} />;
  }
  if (view.loading) return <PageSkeleton stats={4} rows={6} />;

  return (
    <PageShell
      title="Scholarships"
      subtitle={
        <>
          Financial aid applications reviewed on or after {formatDate(SCHOLARSHIP_CUTOFF_ISO)} — earlier applications
          are legacy and out of scope here.
        </>
      }
    >
      <ScholarshipStats
        summary={view.summary}
        filters={view.filters}
        onToggleApproved={view.toggleApproved}
        onToggleZakat={view.toggleZakat}
        onToggleConsent={view.toggleConsent}
      />
      <ScholarshipFilters
        filters={view.filters}
        onQueryChange={view.setQuery}
        onStatusChange={view.setStatus}
        onZakatChange={view.setZakat}
        onConsentChange={view.setConsent}
      />
      <ScholarshipTable rows={view.rows} filtersActive={view.filtersActive} onEdit={view.startEditing} />
      {view.editing && (
        <ScholarshipEditDialog key={view.editing.id} record={view.editing} onClose={view.stopEditing} />
      )}
    </PageShell>
  );
}
