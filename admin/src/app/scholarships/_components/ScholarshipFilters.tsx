import { isOneOf } from "@tanwir/shared/guards";
import { FilterBar, SearchInput, Select } from "@/components/ui";
import {
  CONSENT_FILTERS,
  STATUS_FILTERS,
  ZAKAT_FILTERS,
  type ConsentFilter,
  type ScholarshipFilters as Filters,
  type StatusFilter,
  type ZakatFilter,
} from "../_lib/scholarships";

export default function ScholarshipFilters({
  filters,
  onQueryChange,
  onStatusChange,
  onZakatChange,
  onConsentChange,
}: {
  filters: Filters;
  onQueryChange: (query: string) => void;
  onStatusChange: (status: StatusFilter) => void;
  onZakatChange: (zakat: ZakatFilter) => void;
  onConsentChange: (consent: ConsentFilter) => void;
}) {
  return (
    <FilterBar>
      <SearchInput
        autoFocus
        placeholder="Search by name, email, or program…"
        value={filters.query}
        onValueChange={onQueryChange}
      />
      <Select
        aria-label="Status"
        value={filters.status}
        onValueChange={(value) => {
          if (isOneOf(STATUS_FILTERS, value)) onStatusChange(value);
        }}
        options={[
          { value: "all", label: "All statuses" },
          { value: "approved", label: "Approved" },
          { value: "denied", label: "Denied" },
        ]}
      />
      <Select
        aria-label="Zakat eligibility"
        value={filters.zakat}
        onValueChange={(value) => {
          if (isOneOf(ZAKAT_FILTERS, value)) onZakatChange(value);
        }}
        options={[
          { value: "all", label: "Eligible: all" },
          { value: "yes", label: "Eligible: yes" },
          { value: "no", label: "Eligible: no" },
        ]}
      />
      <Select
        aria-label="Consent"
        value={filters.consent}
        onValueChange={(value) => {
          if (isOneOf(CONSENT_FILTERS, value)) onConsentChange(value);
        }}
        options={[
          { value: "all", label: "Consent: all" },
          { value: "yes", label: "Consent: recorded" },
        ]}
      />
    </FilterBar>
  );
}
