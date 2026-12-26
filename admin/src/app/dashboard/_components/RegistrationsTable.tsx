import { EmptyState, Table, TableCard } from "@/components/ui";
import type { SessionEntry, StudentView } from "../_lib/dashboard";
import { StudentRow } from "./StudentRow";

export function RegistrationsTable({
  rows,
  filtersActive,
  expandedId,
  onToggleExpanded,
  pending,
  onTogglePickup,
}: {
  rows: readonly StudentView[];
  filtersActive: boolean;
  expandedId: string | null;
  onToggleExpanded: (studentId: string) => void;
  pending: ReadonlySet<string>;
  onTogglePickup: (studentId: string, entry: SessionEntry) => void;
}) {
  return (
    <TableCard>
      {rows.length > 0 && (
        <Table>
          <thead>
            <tr>
              <th className="col-status" aria-label="Status" />
              <th>Student</th>
              <th>Phone</th>
              <th>Gender</th>
              <th>Student type</th>
              <th>Courses</th>
              <th className="col-chevron" aria-label="Expand" />
            </tr>
          </thead>
          <tbody>
            {rows.map((student) => (
              <StudentRow
                key={student.id}
                student={student}
                expanded={expandedId === student.id}
                onToggleExpanded={() => onToggleExpanded(student.id)}
                pending={pending}
                onTogglePickup={onTogglePickup}
              />
            ))}
          </tbody>
        </Table>
      )}

      {rows.length === 0 && (
        <EmptyState title="No registrations match">
          {filtersActive ? "Try adjusting your search or filters." : "No students have registered yet."}
        </EmptyState>
      )}
    </TableCard>
  );
}
