"use client";

import { useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  CORNER_DOT_STYLES,
  CORNER_FRAME_STYLES,
  DEFAULT_QR_DESIGN,
  FRAME_STYLES,
  FRAME_TEXT_MAX_LENGTH,
  PATTERN_STYLES,
  qrDesignWarnings,
  type QrCornerDotStyle,
  type QrCornerFrameStyle,
  type QrDesign,
  type QrFrameStyle,
  type QrPatternStyle,
} from "@tanwir/shared/qrDesign";
import { Alert, Button, Field, Hint, IconAlertTriangle, Label, TextInput } from "@/components/ui";
import { cornerSwatchSvg, patternSwatchSvg } from "../_lib/tanwirQr";
import { frameThumbnails, isDefaultQrDesign } from "../_lib/qr";
import { fileToLogoDataUri } from "../_lib/qrFiles";
import { useAsyncAction } from "../_lib/useAsyncAction";
import { IconBackground, IconCorners, IconFrame, IconImage, IconPattern } from "./icons";
import { OptionGroup, OptionTile, Swatch } from "./QrOptionTiles";
import QrColorField from "./QrColorField";
import QrDesignSection, { type QrDesignSectionId } from "./QrDesignSection";

const FRAME_LABELS: Record<QrFrameStyle, string> = {
  none: "None",
  "banner-bottom": "Banner",
  "banner-top": "Top banner",
  pill: "Pill",
  outline: "Outline",
};

const PATTERN_LABELS: Record<QrPatternStyle, string> = {
  dots: "Dots",
  squares: "Classic",
  rounded: "Rounded",
  fluid: "Fluid",
  diamonds: "Diamonds",
};

const CORNER_FRAME_LABELS: Record<QrCornerFrameStyle, string> = {
  rounded: "Rounded",
  square: "Square",
  circle: "Circle",
  leaf: "Leaf",
};

const CORNER_DOT_LABELS: Record<QrCornerDotStyle, string> = CORNER_FRAME_LABELS;

export default function QrDesignEditor({
  design,
  onChange,
  disabled,
}: {
  design: QrDesign;
  onChange: (design: QrDesign) => void;
  disabled?: boolean;
}) {
  const [openSection, setOpenSection] = useState<QrDesignSectionId | null>(null);
  const logoUpload = useAsyncAction();
  const fileInput = useRef<HTMLInputElement>(null);
  const ids = useId();

  const set = <K extends keyof QrDesign>(key: K, value: QrDesign[K]) => onChange({ ...design, [key]: value });
  const toggle = (id: QrDesignSectionId) => setOpenSection((current) => (current === id ? null : id));

  const thumbnails = useMemo(() => frameThumbnails(design), [design]);
  const warnings = useMemo(() => qrDesignWarnings(design), [design]);

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    await logoUpload.run(async () => {
      const uri = await fileToLogoDataUri(file);
      onChange({ ...design, logoMode: "custom", logoDataUri: uri });
    });
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <div className="qr-design">
      <div className="qr-design-heading">
        <Label>Design (optional)</Label>
        {!isDefaultQrDesign(design) && (
          <Button variant="ghost" size="sm" onClick={() => onChange(DEFAULT_QR_DESIGN)} disabled={disabled}>
            Reset to Tanwir default
          </Button>
        )}
      </div>

      <QrDesignSection
        id="frame"
        open={openSection === "frame"}
        onToggle={toggle}
        icon={<IconFrame className="qr-icon" />}
        title="Frame"
        subtitle="Add a call to action that inspires more scans."
      >
        <OptionGroup label="Frame style">
          {FRAME_STYLES.map((style) => (
            <OptionTile
              key={style}
              label={FRAME_LABELS[style]}
              selected={design.frameStyle === style}
              disabled={disabled}
              onSelect={() => set("frameStyle", style)}
            >
              <Swatch svg={thumbnails[style]} className="qr-option-swatch qr-option-swatch-frame" />
            </OptionTile>
          ))}
        </OptionGroup>
        {design.frameStyle !== "none" && (
          <>
            <Field label="Frame text" htmlFor={`${ids}-frame-text`}>
              <TextInput
                id={`${ids}-frame-text`}
                value={design.frameText}
                maxLength={FRAME_TEXT_MAX_LENGTH}
                disabled={disabled}
                placeholder="Scan me"
                onValueChange={(v) => set("frameText", v)}
              />
            </Field>
            <div className="qr-color-row">
              <QrColorField label="Frame" value={design.frameColor} disabled={disabled} onChange={(v) => set("frameColor", v)} />
              {design.frameStyle !== "outline" && (
                <QrColorField label="Text" value={design.frameTextColor} disabled={disabled} onChange={(v) => set("frameTextColor", v)} />
              )}
            </div>
          </>
        )}
      </QrDesignSection>

      <QrDesignSection
        id="pattern"
        open={openSection === "pattern"}
        onToggle={toggle}
        icon={<IconPattern className="qr-icon" />}
        title="QR Code Pattern"
        subtitle="Choose a pattern for your QR code and select colors."
      >
        <OptionGroup label="Pattern style">
          {PATTERN_STYLES.map((style) => (
            <OptionTile
              key={style}
              label={PATTERN_LABELS[style]}
              selected={design.patternStyle === style}
              disabled={disabled}
              onSelect={() => set("patternStyle", style)}
            >
              <Swatch svg={patternSwatchSvg(style, design.foreground)} className="qr-option-swatch" />
            </OptionTile>
          ))}
        </OptionGroup>
        <div className="qr-color-row">
          <QrColorField label="Pattern" value={design.foreground} disabled={disabled} onChange={(v) => set("foreground", v)} />
        </div>
      </QrDesignSection>

      <QrDesignSection
        id="background"
        open={openSection === "background"}
        onToggle={toggle}
        icon={<IconBackground className="qr-icon" />}
        title="Background"
        subtitle="Pick a background color, or remove it for a transparent PNG."
      >
        <OptionGroup label="Background">
          <OptionTile
            label="Color"
            selected={!design.transparentBackground}
            disabled={disabled}
            onSelect={() => set("transparentBackground", false)}
          >
            <span className="qr-option-swatch qr-option-fill" style={{ background: design.background }} />
          </OptionTile>
          <OptionTile
            label="Transparent"
            selected={design.transparentBackground}
            disabled={disabled}
            onSelect={() => set("transparentBackground", true)}
          >
            <span className="qr-option-swatch qr-option-fill qr-checker" />
          </OptionTile>
        </OptionGroup>
        {design.transparentBackground ? (
          <Hint>
            Downloads have no background. Place the code on a light, plain surface so it still scans.
          </Hint>
        ) : (
          <div className="qr-color-row">
            <QrColorField label="Background" value={design.background} disabled={disabled} onChange={(v) => set("background", v)} />
          </div>
        )}
      </QrDesignSection>

      <QrDesignSection
        id="corners"
        open={openSection === "corners"}
        onToggle={toggle}
        icon={<IconCorners className="qr-icon" />}
        title="QR Code Corners"
        subtitle="Select your QR code's corner style."
      >
        <Label className="qr-sub-label" id={`${ids}-corner-frame`}>
          Corner frame
        </Label>
        <OptionGroup labelledBy={`${ids}-corner-frame`}>
          {CORNER_FRAME_STYLES.map((style) => (
            <OptionTile
              key={style}
              label={CORNER_FRAME_LABELS[style]}
              selected={design.cornerFrameStyle === style}
              disabled={disabled}
              onSelect={() => set("cornerFrameStyle", style)}
            >
              <Swatch svg={cornerSwatchSvg(style, design.cornerDotStyle, design.cornerColor)} className="qr-option-swatch" />
            </OptionTile>
          ))}
        </OptionGroup>
        <Label className="qr-sub-label" id={`${ids}-corner-dot`}>
          Corner dot
        </Label>
        <OptionGroup labelledBy={`${ids}-corner-dot`}>
          {CORNER_DOT_STYLES.map((style) => (
            <OptionTile
              key={style}
              label={CORNER_DOT_LABELS[style]}
              selected={design.cornerDotStyle === style}
              disabled={disabled}
              onSelect={() => set("cornerDotStyle", style)}
            >
              <Swatch svg={cornerSwatchSvg(design.cornerFrameStyle, style, design.cornerColor)} className="qr-option-swatch" />
            </OptionTile>
          ))}
        </OptionGroup>
        <div className="qr-color-row">
          <QrColorField label="Corner color" value={design.cornerColor} disabled={disabled} onChange={(v) => set("cornerColor", v)} />
          {design.cornerColor !== design.foreground && (
            <Button variant="ghost" size="sm" disabled={disabled} onClick={() => set("cornerColor", design.foreground)}>
              Match pattern
            </Button>
          )}
        </div>
      </QrDesignSection>

      <QrDesignSection
        id="logo"
        open={openSection === "logo"}
        onToggle={toggle}
        icon={<IconImage className="qr-icon" />}
        title="Add Logo"
        subtitle="Make your QR code unique with your logo or an image."
      >
        <OptionGroup label="Logo">
          <OptionTile
            label="Tanwir"
            selected={design.logoMode === "tanwir"}
            disabled={disabled}
            onSelect={() => set("logoMode", "tanwir")}
          >
            <Image src="/logo.webp" alt="" width={36} height={36} unoptimized className="qr-option-swatch qr-option-img" />
          </OptionTile>
          {design.logoDataUri && (
            <OptionTile
              label="Uploaded"
              selected={design.logoMode === "custom"}
              disabled={disabled}
              onSelect={() => set("logoMode", "custom")}
            >
              <Image src={design.logoDataUri} alt="" width={36} height={36} unoptimized className="qr-option-swatch qr-option-img" />
            </OptionTile>
          )}
          <OptionTile
            label="No logo"
            selected={design.logoMode === "none"}
            disabled={disabled}
            onSelect={() => set("logoMode", "none")}
          >
            <span className="qr-option-swatch qr-option-empty" />
          </OptionTile>
        </OptionGroup>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          hidden
          onChange={(e) => uploadLogo(e.target.files?.[0])}
        />
        <Button size="sm" disabled={disabled} loading={logoUpload.busy} onClick={() => fileInput.current?.click()}>
          {logoUpload.busy ? "Reading…" : design.logoDataUri ? "Upload a different image" : "Upload image"}
        </Button>
        <Hint className="qr-logo-hint">Square logos with a transparent background look best.</Hint>
        {logoUpload.error && <Alert>{logoUpload.error}</Alert>}
      </QrDesignSection>

      {warnings.length > 0 && (
        <div className="qr-design-warnings" role="status">
          {warnings.map((warning) => (
            <p key={warning}>
              <IconAlertTriangle className="qr-meta-icon" /> {warning}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
