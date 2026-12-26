import { EmptyState, Table, TableCard } from "@/components/ui";
import type { Contact } from "../_lib/contacts";
import { ContactRow } from "./ContactRow";

export function ContactsTable({ rows, filtersActive }: { rows: readonly Contact[]; filtersActive: boolean }) {
  return (
    <TableCard>
      {rows.length > 0 ? (
        <Table>
          <thead>
            <tr>
              <th>Contact</th>
              <th>Phone</th>
              <th>Sources</th>
              <th>Last synced</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((contact) => (
              <ContactRow key={contact.id} contact={contact} />
            ))}
          </tbody>
        </Table>
      ) : (
        <EmptyState title="No contacts match">
          {filtersActive ? "Try adjusting your search or filters." : "No contacts have been synced yet."}
        </EmptyState>
      )}
    </TableCard>
  );
}
