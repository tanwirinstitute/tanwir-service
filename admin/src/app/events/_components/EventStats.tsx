import { IconUsers, StatCard, StatGrid } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { EventGroup } from "../_lib/events";
import { IconCalendar, IconTicket } from "./icons";

export function EventStats({ event }: { event: EventGroup }) {
  return (
    <StatGrid>
      <StatCard icon={<IconTicket className="stat-icon-svg" />} label="Registrations" value={event.registrations.length} />
      <StatCard icon={<IconUsers className="stat-icon-svg" />} label="Total attending" value={event.totalAttending} />
      <StatCard
        icon={<IconCalendar className="stat-icon-svg" />}
        label="Registration opened"
        value={formatDate(event.firstRegisteredOn)}
      />
    </StatGrid>
  );
}
