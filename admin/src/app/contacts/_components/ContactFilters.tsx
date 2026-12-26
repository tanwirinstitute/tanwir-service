import { FilterBar, SearchInput } from "@/components/ui";

export function ContactFilters({ query, onQueryChange }: { query: string; onQueryChange: (query: string) => void }) {
  return (
    <FilterBar>
      <SearchInput
        autoFocus
        placeholder="Search by name, email, or phone…"
        value={query}
        onValueChange={onQueryChange}
      />
    </FilterBar>
  );
}
