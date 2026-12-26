import { Button, FilterBar, SearchInput, SegmentedControl, Select, type Segment, type SelectOption } from "@/components/ui";
import { ACTIVE_REGISTRATION_ACADEMIC_YEAR } from "@tanwir/shared/academicTerm";
import type { DashboardFilters as Filters, FilterOptions, StatusFilter } from "../_lib/dashboard";
import type { DashboardFilterActions } from "../_lib/useDashboard";

const STATUS_OPTIONS: readonly Segment<StatusFilter>[] = [
  { value: "all", label: "All" },
  { value: "needs-pickup", label: "Needs pickup" },
  { value: "picked-up", label: "Picked up" },
];

const asOptions = (values: readonly string[]): SelectOption[] => values.map((value) => ({ value, label: value }));

export function DashboardFilters({
  filters,
  options,
  actions,
}: {
  filters: Filters;
  options: FilterOptions;
  actions: DashboardFilterActions;
}) {
  return (
    <FilterBar>
      <SearchInput
        autoFocus
        placeholder="Search by name, email, or phone…"
        value={filters.query}
        onValueChange={actions.setQuery}
      />

      <Select
        label="Registration"
        value={filters.year}
        onValueChange={actions.setYear}
        options={[
          { value: "upcoming", label: `${ACTIVE_REGISTRATION_ACADEMIC_YEAR} & later (active)` },
          { value: "all", label: "All years" },
          ...asOptions(options.years),
        ]}
      />

      <Select
        label="Gender"
        value={filters.gender}
        onValueChange={actions.setGender}
        options={[{ value: "all", label: "All" }, ...asOptions(options.genders)]}
      />

      <Select
        label="Course"
        value={filters.course}
        onValueChange={actions.setCourse}
        options={[{ value: "all", label: "All courses" }, ...asOptions(options.courseNames)]}
      />

      <SegmentedControl label="Materials status" value={filters.status} options={STATUS_OPTIONS} onChange={actions.setStatus} />

      <Button
        pressed={filters.springOnly}
        onClick={actions.toggleSpringOnly}
        title="Show students registered for Spring only: anyone with a Fall registration (including Full Year) is hidden"
      >
        Spring only
      </Button>
    </FilterBar>
  );
}
