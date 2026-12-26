import { EmptyState, Table, TableCard } from "@/components/ui";
import type { ScholarshipRow as Row } from "../_lib/scholarships";
import ScholarshipRow from "./ScholarshipRow";

export default function ScholarshipTable({
  rows,
  filtersActive,
  onEdit,
}: {
  rows: Row[];
  filtersActive: boolean;
  onEdit: (id: string) => void;
}) {
  return (
    <TableCard>
      {rows.length > 0 && (
        <Table>
          <thead>
            <tr>
              <th>Applicant</th>
              <th>Program</th>
              <th>Reviewed</th>
              <th>Status</th>
              <th>Eligible</th>
              <th>Consent</th>
              <th>Award</th>
              <th>Redeemed discount</th>
              <th>Covered by Zakat</th>
              <th aria-label="Edit" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <ScholarshipRow key={row.scholarship.id} row={row} onEdit={onEdit} />
            ))}
          </tbody>
        </Table>
      )}

      {rows.length === 0 && (
        <EmptyState title="No scholarships match">
          {filtersActive ? "Try adjusting your search or filters." : "No scholarship applications in scope yet."}
        </EmptyState>
      )}
    </TableCard>
  );
}
