import { z } from "zod";

export const FRAME_STYLES = ["none", "banner-bottom", "banner-top", "pill", "outline"] as const;
export const PATTERN_STYLES = ["dots", "squares", "rounded", "fluid", "diamonds"] as const;
export const CORNER_FRAME_STYLES = ["rounded", "square", "circle", "leaf"] as const;
export const CORNER_DOT_STYLES = ["rounded", "square", "circle", "leaf"] as const;
export const LOGO_MODES = ["tanwir", "custom", "none"] as const;

export type QrFrameStyle = (typeof FRAME_STYLES)[number];
export type QrPatternStyle = (typeof PATTERN_STYLES)[number];
export type QrCornerFrameStyle = (typeof CORNER_FRAME_STYLES)[number];
export type QrCornerDotStyle = (typeof CORNER_DOT_STYLES)[number];
export type QrLogoMode = (typeof LOGO_MODES)[number];

export interface QrDesign {
  frameStyle: QrFrameStyle;
  frameText: string;
  frameColor: string;
  frameTextColor: string;
  patternStyle: QrPatternStyle;
  foreground: string;
  background: string;
  transparentBackground: boolean;
  cornerFrameStyle: QrCornerFrameStyle;
  cornerDotStyle: QrCornerDotStyle;
  cornerColor: string;
  logoMode: QrLogoMode;
  logoDataUri: string | null;
}

export const FRAME_TEXT_MAX_LENGTH = 32;
export const LOGO_DATA_URI_MAX_LENGTH = 300_000;

const BRAND_GREEN = "#2a6051";

export const DEFAULT_QR_DESIGN: QrDesign = {
  frameStyle: "none",
  frameText: "Scan me",
  frameColor: BRAND_GREEN,
  frameTextColor: "#ffffff",
  patternStyle: "dots",
  foreground: BRAND_GREEN,
  background: "#ffffff",
  transparentBackground: false,
  cornerFrameStyle: "rounded",
  cornerDotStyle: "rounded",
  cornerColor: BRAND_GREEN,
  logoMode: "tanwir",
  logoDataUri: null,
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const IMAGE_DATA_URI = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export function isHexColor(value: string | null | undefined): value is string {
  return typeof value === "string" && HEX_COLOR.test(value);
}

export function isImageDataUri(value: string | null | undefined): value is string {
  return typeof value === "string" && IMAGE_DATA_URI.test(value);
}

function isUploadableLogo(value: string | null | undefined): value is string {
  return isImageDataUri(value) && value.length <= LOGO_DATA_URI_MAX_LENGTH;
}

export type QrDesignInput = { [K in keyof QrDesign]?: QrDesign[K] | null };

function withDefaults(input: QrDesignInput): QrDesign {
  const requestedLogoMode = input.logoMode ?? DEFAULT_QR_DESIGN.logoMode;
  const logoDataUri = requestedLogoMode === "custom" && isUploadableLogo(input.logoDataUri) ? input.logoDataUri : null;
  return {
    frameStyle: input.frameStyle ?? DEFAULT_QR_DESIGN.frameStyle,
    frameText: input.frameText ?? DEFAULT_QR_DESIGN.frameText,
    frameColor: input.frameColor ?? DEFAULT_QR_DESIGN.frameColor,
    frameTextColor: input.frameTextColor ?? DEFAULT_QR_DESIGN.frameTextColor,
    patternStyle: input.patternStyle ?? DEFAULT_QR_DESIGN.patternStyle,
    foreground: input.foreground ?? DEFAULT_QR_DESIGN.foreground,
    background: input.background ?? DEFAULT_QR_DESIGN.background,
    transparentBackground: input.transparentBackground ?? DEFAULT_QR_DESIGN.transparentBackground,
    cornerFrameStyle: input.cornerFrameStyle ?? DEFAULT_QR_DESIGN.cornerFrameStyle,
    cornerDotStyle: input.cornerDotStyle ?? DEFAULT_QR_DESIGN.cornerDotStyle,
    cornerColor: input.cornerColor ?? DEFAULT_QR_DESIGN.cornerColor,
    logoMode: requestedLogoMode === "custom" && !logoDataUri ? "none" : requestedLogoMode,
    logoDataUri,
  };
}

const invalid = (what: string) => ({ error: `Invalid ${what}` });
const hexColor = (what: string) => z.string(invalid(what)).regex(HEX_COLOR, invalid(what));
const frameText = z
  .string(invalid(`frame text (max ${FRAME_TEXT_MAX_LENGTH} characters)`))
  .trim()
  .max(FRAME_TEXT_MAX_LENGTH, invalid(`frame text (max ${FRAME_TEXT_MAX_LENGTH} characters)`));

export const qrDesignInputSchema = z
  .object({
    frameStyle: z.enum(FRAME_STYLES, invalid("frame style")).nullish(),
    frameText: frameText.nullish(),
    frameColor: hexColor("frame color").nullish(),
    frameTextColor: hexColor("frame text color").nullish(),
    patternStyle: z.enum(PATTERN_STYLES, invalid("pattern style")).nullish(),
    foreground: hexColor("pattern color").nullish(),
    background: hexColor("background color").nullish(),
    transparentBackground: z.boolean(invalid("transparent background setting")).nullish(),
    cornerFrameStyle: z.enum(CORNER_FRAME_STYLES, invalid("corner frame style")).nullish(),
    cornerDotStyle: z.enum(CORNER_DOT_STYLES, invalid("corner dot style")).nullish(),
    cornerColor: hexColor("corner color").nullish(),
    logoMode: z.enum(LOGO_MODES, invalid("logo option")).nullish(),
    logoDataUri: z.string().nullish(),
  })
  .superRefine((design, ctx) => {
    if (design.logoMode !== "custom") return;
    if (design.logoDataUri == null) {
      ctx.addIssue({ code: "custom", message: "Upload a logo image or pick another logo option", path: ["logoDataUri"] });
    } else if (!isUploadableLogo(design.logoDataUri)) {
      ctx.addIssue({ code: "custom", message: "Invalid logo image (PNG, JPEG or WebP, under ~200 KB)", path: ["logoDataUri"] });
    }
  })
  .transform(withDefaults);

export const storedQrDesignSchema = z
  .object({
    frameStyle: z.enum(FRAME_STYLES).nullish().catch(null),
    frameText: z.string().trim().max(FRAME_TEXT_MAX_LENGTH).nullish().catch(null),
    frameColor: z.string().regex(HEX_COLOR).nullish().catch(null),
    frameTextColor: z.string().regex(HEX_COLOR).nullish().catch(null),
    patternStyle: z.enum(PATTERN_STYLES).nullish().catch(null),
    foreground: z.string().regex(HEX_COLOR).nullish().catch(null),
    background: z.string().regex(HEX_COLOR).nullish().catch(null),
    transparentBackground: z.boolean().nullish().catch(null),
    cornerFrameStyle: z.enum(CORNER_FRAME_STYLES).nullish().catch(null),
    cornerDotStyle: z.enum(CORNER_DOT_STYLES).nullish().catch(null),
    cornerColor: z.string().regex(HEX_COLOR).nullish().catch(null),
    logoMode: z.enum(LOGO_MODES).nullish().catch(null),
    logoDataUri: z.string().nullish().catch(null),
  })
  .nullish()
  .catch(null)
  .transform((design) => withDefaults(design ?? {}));

export function normalizeQrDesign(design: QrDesignInput): QrDesign {
  return storedQrDesignSchema.parse(design);
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function qrDesignWarnings(design: QrDesign): string[] {
  const warnings: string[] = [];
  const background = design.transparentBackground ? "#ffffff" : design.background;
  const bgLum = relativeLuminance(background);
  for (const [name, color] of [
    ["Pattern", design.foreground],
    ["Corner", design.cornerColor],
  ] as const) {
    if (relativeLuminance(color) > bgLum) {
      warnings.push(`${name} color is lighter than the background — many scanners can't read inverted codes.`);
    } else if (contrastRatio(color, background) < 4) {
      warnings.push(`${name} color has low contrast against the background, which can make the code hard to scan.`);
    }
  }
  return warnings;
}
