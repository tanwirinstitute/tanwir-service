import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { IconLoader } from "./icons";

/** ghost-danger: chromeless until hover, then red (icon-only delete actions). */
export type ButtonVariant = "secondary" | "primary" | "danger" | "ghost" | "ghost-danger";
export type ButtonSize = "sm" | "md";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretch to the container width. */
  block?: boolean;
  /** Toggle buttons: renders the "on" look (e.g. picked up, selected). */
  pressed?: boolean;
  /** Shows a spinner in place of `icon` and disables the button. */
  loading?: boolean;
  /** Leading icon. */
  icon?: ReactNode;
};

/** The one button for the app. Customize with variant/size, or a className for layout only. */
export function Button({
  variant = "secondary",
  size = "md",
  block,
  pressed,
  loading,
  icon,
  className,
  disabled,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("ui-btn", `ui-btn-${variant}`, `ui-btn-${size}`, block && "ui-btn-block", className)}
      disabled={disabled || loading}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <IconLoader className="ui-btn-icon spin" /> : icon && <span className="ui-btn-icon">{icon}</span>}
      {children}
    </button>
  );
}

export type IconButtonProps = Omit<ButtonProps, "icon" | "block" | "children"> & {
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  children: ReactNode;
};

/** Square, icon-only variant of Button. */
export function IconButton({ label, className, children, ...rest }: IconButtonProps) {
  return (
    <Button aria-label={label} title={label} className={cx("ui-btn-icon-only", className)} {...rest}>
      {children}
    </Button>
  );
}
