import { Button } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";
import { displayName, initials } from "@/lib/people";
import type { ScholarshipRow as Row } from "../_lib/scholarships";

const money = (value: number) => formatMoney(value, { cents: false });

function RedeemedDiscount({ row }: { row: Row }) {
  const { match } = row;
  if (match.kind === "no-discount-found") return <span className="status-pill warn">Not redeemed yet</span>;
  if (match.kind === "ambiguous") {
    return <span className="status-pill warn">{match.redemptions.length} redemptions — review</span>;
  }
  return (
    <>
      {match.redemption.promoCode}
      <div className="student-email">
        {match.redemption.courseLabel}
        {row.amountCovered !== null &&
          match.redemption.amountValue < row.amountCovered &&
          ` · payment plan, ${money(match.redemption.amountValue)} so far`}
      </div>
    </>
  );
}

export default function ScholarshipRow({ row, onEdit }: { row: Row; onEdit: (id: string) => void }) {
  const s = row.scholarship;
  return (
    <tr className="student-tr">
      <td className="col-student">
        <div className="student-identity">
          <span className="avatar" aria-hidden="true">
            {initials(s)}
          </span>
          <div>
            <div className="student-name">{displayName(s) || "—"}</div>
            <div className="student-email">{s.email || "—"}</div>
          </div>
        </div>
      </td>
      <td data-label="Program">{s.course || s.form || "—"}</td>
      <td data-label="Reviewed">{formatDate(row.reviewMillis)}</td>
      <td data-label="Status">
        <span className={`status-pill ${row.status === "approved" ? "ok" : row.status === "denied" ? "danger" : "warn"}`}>
          <span className="status-dot" />
          {row.status === "unknown" ? "unset" : row.status}
        </span>
      </td>
      <td data-label="Eligible">
        {row.zakat === "unknown" ? (
          <span className="status-pill warn">unset</span>
        ) : (
          <span className={row.zakat === "yes" ? "status-pill ok" : "source-chip"}>{row.zakat}</span>
        )}
      </td>
      <td data-label="Consent">
        {row.consented === "yes" ? (
          <span className="status-pill ok">yes</span>
        ) : (
          <span className="source-chip">not recorded</span>
        )}
      </td>
      <td data-label="Award">{s.need || "—"}</td>
      <td data-label="Redeemed discount">
        <RedeemedDiscount row={row} />
      </td>
      <td data-label="Covered by Zakat">{row.amountCovered !== null ? money(row.amountCovered) : "—"}</td>
      <td className="col-edit">
        <Button size="sm" onClick={() => onEdit(s.id)}>
          Edit
        </Button>
      </td>
    </tr>
  );
}
