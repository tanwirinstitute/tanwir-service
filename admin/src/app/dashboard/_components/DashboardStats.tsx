import { IconUsers, StatCard, StatGrid } from "@/components/ui";
import type { RegistrationStats, StatusFilter } from "../_lib/dashboard";
import { IconBookOpen, IconCheckCircle, IconPackage } from "./icons";

export function DashboardStats({
  studentCount,
  stats,
  status,
  onToggleStatus,
}: {
  studentCount: number;
  stats: RegistrationStats;
  status: StatusFilter;
  onToggleStatus: (status: StatusFilter) => void;
}) {
  return (
    <StatGrid>
      <StatCard icon={<IconUsers className="stat-icon-svg" />} label="Students" value={studentCount} />
      <StatCard icon={<IconBookOpen className="stat-icon-svg" />} label="Registrations" value={stats.total} />
      <StatCard
        icon={<IconPackage className="stat-icon-svg" />}
        label="Needs pickup"
        value={stats.needsPickup}
        onClick={() => onToggleStatus("needs-pickup")}
        active={status === "needs-pickup"}
      />
      <StatCard
        icon={<IconCheckCircle className="stat-icon-svg" />}
        label="Picked up"
        value={stats.pickedUp}
        onClick={() => onToggleStatus("picked-up")}
        active={status === "picked-up"}
      />
    </StatGrid>
  );
}
