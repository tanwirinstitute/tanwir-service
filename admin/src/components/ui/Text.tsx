import type { FormHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { IconAlertTriangle, IconLoader } from "./icons";

type StackGap = "sm" | "md" | "lg";

const stackClass = (gap: StackGap, className?: string) => cx("ui-stack", `ui-stack-${gap}`, className);

/** Vertical stack with consistent spacing between form fields / blocks. */
export function Stack({ gap = "md", className, ...rest }: HTMLAttributes<HTMLDivElement> & { gap?: StackGap }) {
  return <div className={stackClass(gap, className)} {...rest} />;
}

/** A <form> laid out as a Stack. */
export function FormStack({ gap = "md", className, ...rest }: FormHTMLAttributes<HTMLFormElement> & { gap?: StackGap }) {
  return <form className={stackClass(gap, className)} {...rest} />;
}

/** Small uppercase heading for a panel or group of controls (same look as a Field label). */
export function Label({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("ui-label", className)} {...rest} />;
}

/** Muted helper text that isn't tied to a single Field (Field has its own `hint` prop). */
export function Hint({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("ui-hint", className)} {...rest} />;
}

export type AlertTone = "error" | "warning" | "info";

/** Inline message inside a form or card. Use ErrorState for full-page failures. */
export function Alert({
  tone = "error",
  icon,
  className,
  children,
}: {
  tone?: AlertTone;
  /** Defaults to a warning triangle for error/warning, none for info. */
  icon?: ReactNode | false;
  className?: string;
  children: ReactNode;
}) {
  const glyph = icon === undefined ? (tone === "info" ? null : <IconAlertTriangle />) : icon;
  return (
    <div className={cx("ui-alert", `ui-alert-${tone}`, className)} role={tone === "error" ? "alert" : "status"}>
      {glyph && <span className="ui-alert-icon">{glyph}</span>}
      <div className="ui-alert-body">{children}</div>
    </div>
  );
}

/** Inline "Loading…" row with a spinner. */
export function Loading({ children = "Loading…", className }: { children?: ReactNode; className?: string }) {
  return (
    <p className={cx("ui-loading", className)} role="status">
      <IconLoader className="ui-loading-icon spin" />
      {children}
    </p>
  );
}
