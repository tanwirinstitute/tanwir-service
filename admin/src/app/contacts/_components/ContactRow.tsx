import { displayName, initials } from "@/lib/people";
import { lastSyncedAt, SOURCE_LABELS, type Contact } from "../_lib/contacts";

export function ContactRow({ contact }: { contact: Contact }) {
  return (
    <tr className="student-tr">
      <td className="col-student">
        <div className="student-identity">
          <span className="avatar" aria-hidden="true">
            {initials(contact)}
          </span>
          <div>
            <div className="student-name">{displayName(contact)}</div>
            <div className="student-email">{contact.email}</div>
          </div>
        </div>
      </td>
      <td className="col-phone" data-label="Phone">
        {contact.phone || "—"}
      </td>
      <td data-label="Sources">
        <div className="source-chip-list">
          {contact.sources.map((entry) => (
            <span key={entry.source} className="source-chip">
              {SOURCE_LABELS[entry.source]}
            </span>
          ))}
        </div>
      </td>
      <td data-label="Last synced">{lastSyncedAt(contact) || "—"}</td>
    </tr>
  );
}
