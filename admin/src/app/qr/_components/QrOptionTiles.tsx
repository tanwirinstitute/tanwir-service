import type { ReactNode } from "react";

export function Swatch({ svg, className }: { svg: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function OptionGroup({ label, labelledBy, children }: { label?: string; labelledBy?: string; children: ReactNode }) {
  return (
    <div className="qr-option-grid" role="radiogroup" aria-label={label} aria-labelledby={labelledBy}>
      {children}
    </div>
  );
}

export function OptionTile({
  label,
  selected,
  disabled,
  onSelect,
  children,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      className={`qr-option${selected ? " selected" : ""}`}
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
    >
      {children}
      <span className="qr-option-label">{label}</span>
    </button>
  );
}
