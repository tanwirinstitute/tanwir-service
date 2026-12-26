import type { ContactSource } from "@tanwir/shared/types/contact";
import { IconUsers, StatCard, StatGrid } from "@/components/ui";
import { SOURCE_LABELS, SOURCE_ORDER, type SourceFilter } from "../_lib/contacts";

export function ContactStats({
  totalCount,
  sourceCounts,
  sourceFilter,
  onShowAll,
  onToggleSource,
}: {
  totalCount: number;
  sourceCounts: ReadonlyMap<ContactSource, number>;
  sourceFilter: SourceFilter;
  onShowAll: () => void;
  onToggleSource: (source: ContactSource) => void;
}) {
  return (
    <StatGrid>
      <StatCard
        icon={<IconUsers className="stat-icon-svg" />}
        label="All contacts"
        value={totalCount}
        onClick={onShowAll}
        active={sourceFilter === "all"}
      />
      {SOURCE_ORDER.map((source) => (
        <StatCard
          key={source}
          icon={<IconUsers className="stat-icon-svg" />}
          label={SOURCE_LABELS[source]}
          value={sourceCounts.get(source) ?? 0}
          onClick={() => onToggleSource(source)}
          active={sourceFilter === source}
        />
      ))}
    </StatGrid>
  );
}
