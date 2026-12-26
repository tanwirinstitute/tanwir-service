"use client";

import { useMemo } from "react";
import type { QrDesign } from "@tanwir/shared/qrDesign";
import { qrSvg } from "../_lib/qr";

export default function QrPreview({
  url,
  design,
  tanwirLogo,
  className,
}: {
  url: string;
  design: QrDesign;
  tanwirLogo: string | null;
  className?: string;
}) {
  const svg = useMemo(() => qrSvg(url, design, tanwirLogo), [url, design, tanwirLogo]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}
