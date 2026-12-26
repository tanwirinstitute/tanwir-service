import type { ReactNode } from "react";
import { IconChevronRight } from "@/components/ui";

export type QrDesignSectionId = "frame" | "pattern" | "background" | "corners" | "logo";

export default function QrDesignSection({
  id,
  open,
  onToggle,
  icon,
  title,
  subtitle,
  children,
}: {
  id: QrDesignSectionId;
  open: boolean;
  onToggle: (id: QrDesignSectionId) => void;
  icon: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className={`qr-design-section${open ? " open" : ""}`}>
      <button
        type="button"
        className="qr-design-head"
        aria-expanded={open}
        aria-controls={`qr-design-${id}`}
        onClick={() => onToggle(id)}
      >
        <span className="qr-design-icon">{icon}</span>
        <span className="qr-design-text">
          <span className="qr-design-title">{title}</span>
          <span className="qr-design-subtitle">{subtitle}</span>
        </span>
        <IconChevronRight className="qr-design-chevron" />
      </button>
      {open && (
        <div className="qr-design-body" id={`qr-design-${id}`}>
          {children}
        </div>
      )}
    </div>
  );
}
