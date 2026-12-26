"use client";

import type { LapsedPlansReport } from "@tanwir/shared/types/lapsedPlans";
import { Alert, Button, EmptyState, Table, TableCard } from "@/components/ui";
import { PageError, PageShell } from "@/components/page";
import { useLapsedPlans } from "./_lib/useLapsedPlans";
import LapsedPlanStats from "./_components/LapsedPlanStats";
import LapsedPlanFilters from "./_components/LapsedPlanFilters";
import LapsedPlanRow from "./_components/LapsedPlanRow";

export default function LapsedPlansClient({ report, error }: { report: LapsedPlansReport | null; error: string | null }) {
  const { filters, products, rows, stats, exportCsv } = useLapsedPlans(report);

  if (error || !report) {
    return <PageError title="Couldn't load payment plans from Squarespace" message={error} />;
  }

  return (
    <PageShell
      title="Lapsed Payment Plans"
      subtitle={`${report.academicYear} plans with a missed installment. Squarespace cancels a plan 15 days after a missed payment.`}
      actions={
        <Button onClick={exportCsv} disabled={rows.length === 0} title="Exports the students currently shown below as a CSV">
          Export CSV
        </Button>
      }
    >
      <LapsedPlanStats stats={stats} />

      {report.productsMissingListPrice.length > 0 && (
        <Alert tone="warning">
          Not checked, because these courses have no list price in <code>coursePricing.ts</code>:{" "}
          {report.productsMissingListPrice.join(", ")}.
        </Alert>
      )}

      <LapsedPlanFilters products={products} {...filters} />

      <TableCard>
        {rows.length > 0 ? (
          <Table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Student</th>
                <th>Phone</th>
                <th>Course</th>
                <th>Paid</th>
                <th>Outstanding</th>
                <th>Missed payment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((plan) => (
                <LapsedPlanRow key={plan.lineItemId} plan={plan} />
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title={report.plans.length === 0 ? "No missed payments" : "No students match"}>
            {report.plans.length === 0
              ? "Everyone on a payment plan this year is paid up or still paying."
              : "Try adjusting your search, status, or course filter."}
          </EmptyState>
        )}
      </TableCard>
    </PageShell>
  );
}
