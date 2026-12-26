import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { IconLoader } from "./icons";

export type ButtonVariant = "secondary" | "primary" | "danger" | "ghost" | "ghost-danger";
export type ButtonSize = "sm" | "md";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  pressed?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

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
  label: string;
  children: ReactNode;
};

export function IconButton({ label, className, children, ...rest }: IconButtonProps) {
  return (
    <Button aria-label={label} title={label} className={cx("ui-btn-icon-only", className)} {...rest}>
      {children}
    </Button>
  );
}
