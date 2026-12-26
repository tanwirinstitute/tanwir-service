import type { LapsedPlan } from "@tanwir/shared/types/lapsedPlans";
import { formatDate, formatMoney } from "@/lib/format";
import { displayName, initials } from "@/lib/people";
import { daysUntil, outstandingAmount } from "../_lib/lapsedPlans";

export default function LapsedPlanRow({ plan: p }: { plan: LapsedPlan }) {
  const atRisk = p.status === "at-risk";
  return (
    <tr className="student-tr">
      <td data-label="Status">
        <span className={atRisk ? "status-pill warn" : "status-pill danger"}>
          <span className="status-dot" aria-hidden="true" />
          {atRisk ? `${daysUntil(p.cancelsOn)} days left` : "Cancelled"}
        </span>
        <div className="student-email">
          {atRisk ? `Cancels ${formatDate(p.cancelsOn)}` : `On ${formatDate(p.cancelsOn)}`}
        </div>
      </td>
      <td className="col-student">
        <div className="student-identity">
          <span className="avatar" aria-hidden="true">
            {initials(p)}
          </span>
          <div>
            <div className="student-name">{displayName(p)}</div>
            <div className="student-email">{p.email}</div>
          </div>
        </div>
      </td>
      <td className="col-phone" data-label="Phone">
        {p.phone || "—"}
      </td>
      <td data-label="Course">{p.courseLabel}</td>
      <td data-label="Paid">
        {formatMoney(p.amountPaid)} of {formatMoney(p.expectedTotal)}
        <div className="student-email">
          {p.installmentsPaid} × {formatMoney(p.installmentAmount)}
        </div>
      </td>
      <td data-label="Outstanding">{formatMoney(outstandingAmount(p))}</td>
      <td data-label="Missed payment">
        {formatDate(p.missedPaymentOn)}
        <div className="student-email">Last paid {formatDate(p.lastPaymentOn)}</div>
      </td>
    </tr>
  );
}
