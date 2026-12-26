import { DEFAULT_QR_DESIGN, isHexColor, type QrDesign, type QrFrameStyle } from "@tanwir/shared/qrDesign";
import { buildTanwirQrSvg } from "./tanwirQr";

export const DRAFT_SLUG_PLACEHOLDER = "xxxxxxx";

export function qrLinkBase(origin: string): string {
  return `${origin.replace(/\/$/, "")}/qr/`;
}

export function resolveQrLogo(design: QrDesign, tanwirLogoDataUri: string | null): string | null {
  if (design.logoMode === "tanwir") return tanwirLogoDataUri;
  if (design.logoMode === "custom") return design.logoDataUri;
  return null;
}

export function qrSvg(url: string, design: QrDesign, tanwirLogoDataUri: string | null): string {
  return buildTanwirQrSvg(url, { design, logoDataUri: resolveQrLogo(design, tanwirLogoDataUri) });
}

export function qrFilename(slug: string, format: "svg" | "png"): string {
  return `tanwir-qr-${slug}.${format}`;
}

export function isDefaultQrDesign(design: QrDesign): boolean {
  return JSON.stringify(design) === JSON.stringify(DEFAULT_QR_DESIGN);
}

export function parseHexInput(raw: string): string | null {
  const trimmed = raw.trim();
  const hex = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  return isHexColor(hex) ? hex.toLowerCase() : null;
}

const THUMBNAIL_CONTENT = "tanwir";

export function frameThumbnails(design: QrDesign): Record<QrFrameStyle, string> {
  const thumbnail = (frameStyle: QrFrameStyle) =>
    buildTanwirQrSvg(THUMBNAIL_CONTENT, { design: { ...design, frameStyle, frameText: "Scan me" } });
  return {
    none: thumbnail("none"),
    "banner-bottom": thumbnail("banner-bottom"),
    "banner-top": thumbnail("banner-top"),
    pill: thumbnail("pill"),
    outline: thumbnail("outline"),
  };
}
