import Image from "next/image";
import { Label } from "@/components/ui";

export default function EmailPreview({ subject, bodyHtml }: { subject: string; bodyHtml: string }) {
  return (
    <div className="ec-panel ec-preview">
      <Label>Preview</Label>
      <div className="ec-preview-card">
        <p className="ec-preview-subject">{subject || "(no subject)"}</p>
        <div className="ec-preview-logo">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} />
        </div>
        <div className="ec-preview-body" dangerouslySetInnerHTML={{ __html: bodyHtml || "<p><em>Start writing to see a preview…</em></p>" }} />
      </div>
    </div>
  );
}
