import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx";
import { IconChevronDown, IconSearch } from "./icons";

/** Uppercase label + control + optional hint. Wrap any form control in it. */
export function Field({
  label,
  hint,
  htmlFor,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("ui-field", className)}>
      <label className="ui-field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="ui-field-hint">{hint}</p>}
    </div>
  );
}

export type SelectOption = { value: string; label: ReactNode; disabled?: boolean };

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & {
  /** Visible label. Without it, pass `aria-label`. */
  label?: ReactNode;
  options?: SelectOption[];
  onValueChange?: (value: string) => void;
  onChange?: SelectHTMLAttributes<HTMLSelectElement>["onChange"];
};

/** The one dropdown for the app. Pass `options`, or `<option>` children for custom rendering. */
export function Select({ label, options, onValueChange, onChange, className, id, children, ...rest }: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const control = (
    <div className={cx("ui-select", !label && className)}>
      <select
        id={selectId}
        onChange={(event) => {
          onChange?.(event);
          onValueChange?.(event.target.value);
        }}
        {...rest}
      >
        {options?.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
        {children}
      </select>
      <IconChevronDown className="ui-select-chevron" />
    </div>
  );
  if (!label) return control;
  return (
    <Field label={label} htmlFor={selectId} className={className}>
      {control}
    </Field>
  );
}

export type TextInputProps = InputHTMLAttributes<HTMLInputElement> & {
  onValueChange?: (value: string) => void;
  /** Monospace + compact, for codes like hex colours. */
  mono?: boolean;
};

/** The one text input for the app. */
export function TextInput({ className, onChange, onValueChange, mono, type = "text", ...rest }: TextInputProps) {
  return (
    <input
      type={type}
      className={cx("ui-input", mono && "ui-input-mono", className)}
      onChange={(event) => {
        onChange?.(event);
        onValueChange?.(event.target.value);
      }}
      {...rest}
    />
  );
}

/** TextInput with a leading search icon; grows to fill a FilterBar. */
export function SearchInput({ className, ...rest }: TextInputProps) {
  return (
    <div className={cx("ui-search", className)}>
      <IconSearch className="ui-search-icon" />
      <TextInput type="search" aria-label={rest.placeholder} {...rest} />
    </div>
  );
}

export type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  onValueChange?: (value: string) => void;
};

/** Multi-line TextInput; same surface, vertical resize only. */
export function TextArea({ className, onChange, onValueChange, rows = 3, ...rest }: TextAreaProps) {
  return (
    <textarea
      rows={rows}
      className={cx("ui-input", "ui-textarea", className)}
      onChange={(event) => {
        onChange?.(event);
        onValueChange?.(event.target.value);
      }}
      {...rest}
    />
  );
}
