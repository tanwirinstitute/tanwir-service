import { IconUsers, StatCard, StatGrid, type IconProps } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import type { LapsedPlanStats as Stats } from "../_lib/lapsedPlans";

function IconClock({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function IconWallet({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M16 12.5h2" />
      <path d="M3 9.5h18" />
    </svg>
  );
}

export default function LapsedPlanStats({ stats }: { stats: Stats }) {
  return (
    <StatGrid>
      <StatCard icon={<IconClock className="stat-icon-svg" />} label="At risk: reach out" value={stats.atRisk} />
      <StatCard icon={<IconUsers className="stat-icon-svg" />} label="Cancelled: fix manually" value={stats.cancelled} />
      <StatCard icon={<IconWallet className="stat-icon-svg" />} label="Outstanding" value={formatMoney(stats.outstanding)} />
    </StatGrid>
  );
}
