import { FilterBar, SearchInput, Select } from "@/components/ui";
import { eventLabel, type EventGroup } from "../_lib/events";

export function EventFilters({
  query,
  onQueryChange,
  events,
  activeKey,
  onEventChange,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  events: readonly EventGroup[];
  activeKey: string;
  onEventChange: (key: string) => void;
}) {
  return (
    <FilterBar>
      <SearchInput placeholder="Search by name, email, phone, or order #…" value={query} onValueChange={onQueryChange} />
      <Select
        label="Event"
        value={activeKey}
        onValueChange={onEventChange}
        disabled={events.length === 0}
        options={events.map((event) => ({ value: event.key, label: eventLabel(event) }))}
      />
    </FilterBar>
  );
}
