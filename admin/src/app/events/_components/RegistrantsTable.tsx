import { EmptyState, Table, TableCard } from "@/components/ui";
import type { Registration } from "../_lib/events";
import { RegistrantRow } from "./RegistrantRow";

export function RegistrantsTable({ rows, hasEvents }: { rows: readonly Registration[]; hasEvents: boolean }) {
  return (
    <TableCard>
      {rows.length > 0 ? (
        <Table>
          <thead>
            <tr>
              <th>Registrant</th>
              <th>Phone</th>
              <th>Attending</th>
              <th>Registered</th>
              <th>Order #</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((registration) => (
              <RegistrantRow key={registration.id} registration={registration} />
            ))}
          </tbody>
        </Table>
      ) : hasEvents ? (
        <EmptyState title="No registrants match">Try adjusting your search.</EmptyState>
      ) : (
        <EmptyState title="No event registrations yet">
          Registrations appear here once the Squarespace sync picks up orders for products tagged “events”.
        </EmptyState>
      )}
    </TableCard>
  );
}
