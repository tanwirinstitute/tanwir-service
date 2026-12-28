import { renderNewsletter } from "@tanwir/shared/newsletter";
import type { EmailContent } from "../_lib/emailApi";
import Image from "next/image";
import { Label } from "@/components/ui";

export default function EmailPreview({ subject, bodyHtml, layout }: EmailContent) {
  const body = bodyHtml || "<p><em>Start writing to see a preview…</em></p>";
  return (
    <div className="ec-panel ec-preview">
      <Label>Preview</Label>
      <div className="ec-preview-card">
        <p className="ec-preview-subject">{subject || "(no subject)"}</p>
        {layout === "newsletter" ? (
          <div dangerouslySetInnerHTML={{ __html: renderNewsletter(body) }} />
        ) : (
          <>
            <div className="ec-preview-logo">
              <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} />
            </div>
            <div className="ec-preview-body" dangerouslySetInnerHTML={{ __html: body }} />
          </>
        )}
      </div>
    </div>
  );
}
