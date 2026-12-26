import { FilterBar, SearchInput, SegmentedControl, Select, type Segment } from "@/components/ui";
import { ALL_COURSES, type StatusFilter } from "../_lib/lapsedPlans";

const STATUS_FILTERS: Segment<StatusFilter>[] = [
  { value: "all", label: "All" },
  { value: "at-risk", label: "At risk" },
  { value: "cancelled", label: "Cancelled" },
];

export default function LapsedPlanFilters({
  query,
  status,
  product,
  products,
  setQuery,
  setStatus,
  setProduct,
}: {
  query: string;
  status: StatusFilter;
  product: string;
  products: readonly string[];
  setQuery: (query: string) => void;
  setStatus: (status: StatusFilter) => void;
  setProduct: (product: string) => void;
}) {
  return (
    <FilterBar>
      <SearchInput placeholder="Search by name, email, or phone…" value={query} onValueChange={setQuery} />
      <SegmentedControl label="Plan status" value={status} options={STATUS_FILTERS} onChange={setStatus} />
      <Select
        aria-label="Course"
        value={product}
        onValueChange={setProduct}
        options={[{ value: ALL_COURSES, label: "All courses" }, ...products.map((name) => ({ value: name, label: name }))]}
      />
    </FilterBar>
  );
}
