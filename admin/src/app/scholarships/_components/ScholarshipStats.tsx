import { IconAlertTriangle, StatCard, StatGrid, type IconProps } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import type { ScholarshipFilters, ScholarshipSummary } from "../_lib/scholarships";

function IconHeart({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20.5s-7.5-4.6-9.7-9.2C.9 8 2.3 4.8 5.5 4c2-.5 4 .3 5.2 2 .1.1.2.3.3.4.1-.1.2-.3.3-.4 1.2-1.7 3.2-2.5 5.2-2 3.2.8 4.6 4 3.2 7.3-2.2 4.6-9.7 9.2-9.7 9.2z" />
    </svg>
  );
}

export default function ScholarshipStats({
  summary,
  filters,
  onToggleApproved,
  onToggleZakat,
  onToggleConsent,
}: {
  summary: ScholarshipSummary;
  filters: ScholarshipFilters;
  onToggleApproved: () => void;
  onToggleZakat: () => void;
  onToggleConsent: () => void;
}) {
  return (
    <>
      <StatGrid>
        <StatCard
          icon={<IconHeart className="stat-icon-svg" />}
          label="Approved"
          value={summary.approvedCount}
          onClick={onToggleApproved}
          active={filters.status === "approved"}
        />
        <StatCard
          icon={<IconHeart className="stat-icon-svg" />}
          label="Zakat-eligible"
          value={summary.eligibleCount}
          onClick={onToggleZakat}
          active={filters.zakat === "yes"}
        />
        <StatCard
          icon={<IconHeart className="stat-icon-svg" />}
          label="Consented"
          value={summary.consentedCount}
          onClick={onToggleConsent}
          active={filters.consent === "yes"}
        />
        <StatCard
          icon={<IconHeart className="stat-icon-svg" />}
          label="Covered by Zakat"
          value={formatMoney(summary.totalCovered, { cents: false })}
        />
        <StatCard icon={<IconAlertTriangle className="stat-icon-svg" />} label="Needs manual review" value={summary.needsReview} />
      </StatGrid>

      <p className="dashboard-subtitle" style={{ marginTop: "-0.5rem" }}>
        &quot;Zakat-eligible&quot; and &quot;Consented&quot; are two different facts — eligible for Zakat funding vs.
        having actually agreed to it being used on their award — and only an approved award with both counts toward
        &quot;Covered by Zakat.&quot; That figure is the course&apos;s full price times the percentage on the FAID
        promo code actually redeemed at checkout — not the amount on that order, which is only one installment for a
        recipient on a payment plan. A recipient who hasn&apos;t registered yet, whose account has more than one FAID
        redemption that can&apos;t be disambiguated, or whose course has no price on file yet, is excluded from the
        total and flagged below instead of guessed at.
      </p>
    </>
  );
}
