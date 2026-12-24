import type { HTMLAttributes, ReactNode, TableHTMLAttributes } from "react";
import { cx } from "./cx";
import { IconAlertTriangle, IconInbox } from "./icons";

/** Horizontal row of search + filters above a table. */
export function FilterBar({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("filter-bar", className)} {...rest} />;
}

/** Card that holds a table (scrolls horizontally) and/or its empty state. */
export function TableCard({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx("table-wrap", className)} {...rest}>
      {children}
    </div>
  );
}

/** The app's data table. Use native thead/tbody/tr/th/td inside. `nested` for tables inside expanded rows. */
export function Table({ nested, className, ...rest }: TableHTMLAttributes<HTMLTableElement> & { nested?: boolean }) {
  const table = <table className={cx(nested ? "course-table" : "crm-table", className)} {...rest} />;
  return nested ? table : <div className="table-scroll">{table}</div>;
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="empty-state">
      {icon ?? <IconInbox className="empty-icon" />}
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Centered full-page error card (e.g. data failed to load). */
export function ErrorState({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="state-card state-card-error">
      <IconAlertTriangle className="state-icon" />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && <div className="state-card-action">{action}</div>}
    </div>
  );
}

export function StatGrid({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("stat-grid", className)} {...rest} />;
}

export type StatCardProps = {
  icon: ReactNode;
  label: ReactNode;
  value: ReactNode;
  /** Makes the card a button (e.g. click to filter). */
  onClick?: () => void;
  active?: boolean;
  className?: string;
};

export function StatCard({ icon, label, value, onClick, active, className }: StatCardProps) {
  const body = (
    <>
      <span className="stat-icon">{icon}</span>
      <span className="stat-body">
        <span className="stat-value">{value}</span>
        <span className="stat-label">{label}</span>
      </span>
    </>
  );
  const classes = cx("stat-card", onClick && "stat-card-actionable", active && "stat-card-active", className);
  return onClick ? (
    <button type="button" className={classes} onClick={onClick} aria-pressed={active}>
      {body}
    </button>
  ) : (
    <div className={classes}>{body}</div>
  );
}
