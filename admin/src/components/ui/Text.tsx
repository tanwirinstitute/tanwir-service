import type { FormHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { IconAlertTriangle, IconLoader } from "./icons";

type StackGap = "sm" | "md" | "lg";

const stackClass = (gap: StackGap, className?: string) => cx("ui-stack", `ui-stack-${gap}`, className);

export function Stack({ gap = "md", className, ...rest }: HTMLAttributes<HTMLDivElement> & { gap?: StackGap }) {
  return <div className={stackClass(gap, className)} {...rest} />;
}

export function FormStack({ gap = "md", className, ...rest }: FormHTMLAttributes<HTMLFormElement> & { gap?: StackGap }) {
  return <form className={stackClass(gap, className)} {...rest} />;
}

export function Label({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("ui-label", className)} {...rest} />;
}

export function Hint({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("ui-hint", className)} {...rest} />;
}

export type AlertTone = "error" | "warning" | "info";

export function Alert({
  tone = "error",
  icon,
  className,
  children,
}: {
  tone?: AlertTone;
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

export function Loading({ children = "Loading…", className }: { children?: ReactNode; className?: string }) {
  return (
    <p className={cx("ui-loading", className)} role="status">
      <IconLoader className="ui-loading-icon spin" />
      {children}
    </p>
  );
}
