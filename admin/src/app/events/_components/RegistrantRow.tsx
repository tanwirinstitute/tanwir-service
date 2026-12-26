import { displayName, initials } from "@/lib/people";
import { formatDate } from "@/lib/format";
import type { Registration } from "../_lib/events";

export function RegistrantRow({ registration }: { registration: Registration }) {
  return (
    <tr className="student-tr">
      <td className="col-student">
        <div className="student-identity">
          <span className="avatar" aria-hidden="true">
            {initials(registration)}
          </span>
          <div>
            <div className="student-name">{displayName(registration)}</div>
            <div className="student-email">{registration.email}</div>
          </div>
        </div>
      </td>
      <td className="col-phone" data-label="Phone">
        {registration.phone || "—"}
      </td>
      <td data-label="Attending">{registration.attending}</td>
      <td data-label="Registered">{formatDate(registration.registeredOn)}</td>
      <td data-label="Order #">{registration.orderNumber}</td>
    </tr>
  );
}
