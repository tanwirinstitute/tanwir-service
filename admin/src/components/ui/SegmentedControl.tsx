import type { ReactNode } from "react";
import { cx } from "./cx";

export type Segment<T extends string> = { value: T; label: ReactNode };

/** Single-choice toggle group (the app's "radio" control). */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: readonly Segment<T>[];
  onChange: (value: T) => void;
  /** Accessible name for the group. */
  label: string;
  className?: string;
}) {
  return (
    <div className={cx("ui-segmented", className)} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            className={cx("ui-segmented-btn", active && "active")}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
