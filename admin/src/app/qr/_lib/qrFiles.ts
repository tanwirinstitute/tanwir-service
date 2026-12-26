import { LOGO_DATA_URI_MAX_LENGTH, type QrDesign } from "@tanwir/shared/qrDesign";
import { downloadBlob } from "@/lib/download";
import { qrFilename, qrSvg } from "./qr";
import { tanwirQrPng } from "./tanwirQr";

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("logo read failed"));
    reader.onerror = () => reject(new Error("logo read failed"));
    reader.readAsDataURL(blob);
  });
}

export async function loadTanwirLogoDataUri(): Promise<string> {
  const res = await fetch("/logo.webp");
  if (!res.ok) throw new Error("logo fetch failed");
  return blobToDataUri(await res.blob());
}

const LOGO_MAX_PIXELS = 256;

export async function fileToLogoDataUri(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file");
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Couldn't read that image"));
      img.src = objectUrl;
    });
    const naturalW = image.naturalWidth || LOGO_MAX_PIXELS;
    const naturalH = image.naturalHeight || LOGO_MAX_PIXELS;
    const scale = Math.min(1, LOGO_MAX_PIXELS / Math.max(naturalW, naturalH));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(naturalW * scale));
    canvas.height = Math.max(1, Math.round(naturalH * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    let uri = canvas.toDataURL("image/png");
    if (uri.length > LOGO_DATA_URI_MAX_LENGTH) uri = canvas.toDataURL("image/webp", 0.85);
    if (uri.length > LOGO_DATA_URI_MAX_LENGTH || !uri.startsWith("data:image/")) {
      throw new Error("That image is too detailed to use as a logo — try a simpler version");
    }
    return uri;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function downloadQrCode(
  { url, slug, design, tanwirLogo }: { url: string; slug: string; design: QrDesign; tanwirLogo: string | null },
  format: "svg" | "png"
): Promise<void> {
  const svg = qrSvg(url, design, tanwirLogo);
  const blob = format === "svg" ? new Blob([svg], { type: "image/svg+xml" }) : await tanwirQrPng(svg);
  downloadBlob(blob, qrFilename(slug, format));
}
