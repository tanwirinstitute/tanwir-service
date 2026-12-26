import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button, ErrorState, TableCard } from "@/components/ui";
import SignOutButton from "./SignOutButton";

export function PageShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link href="/" className="brand brand-link">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo" priority />
          <div>
            <h1>{title}</h1>
            {subtitle && <p className="dashboard-subtitle">{subtitle}</p>}
          </div>
        </Link>
        <div className="dashboard-header-actions">
          {actions}
          <SignOutButton />
        </div>
      </header>
      {children}
    </main>
  );
}

export function PageSkeleton({ stats = 4, rows = 6 }: { stats?: number; rows?: number }) {
  return (
    <main className="dashboard-shell" aria-busy="true">
      <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
      <div className="skel skel-title" />
      <div className="skel skel-subtitle" />
      {stats > 0 && (
        <div className="stat-grid">
          {Array.from({ length: stats }, (_, i) => (
            <div className="skel skel-stat" key={i} />
          ))}
        </div>
      )}
      <div className="skel skel-filterbar" />
      <TableCard>
        {Array.from({ length: rows }, (_, i) => (
          <div className="skel-row" key={i}>
            <div className="skel skel-avatar" />
            <div className="skel-row-lines">
              <div className="skel skel-line-short" />
              <div className="skel skel-line-long" />
            </div>
          </div>
        ))}
      </TableCard>
    </main>
  );
}

export function PageError({
  title,
  message,
  onSignIn,
}: {
  title: ReactNode;
  message?: ReactNode;
  onSignIn?: () => void;
}) {
  return (
    <main className="dashboard-shell">
      <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo skel-logo" priority />
      <ErrorState
        title={title}
        action={
          onSignIn && (
            <Button block onClick={onSignIn}>
              Back to sign in
            </Button>
          )
        }
      >
        {message}
      </ErrorState>
    </main>
  );
}
