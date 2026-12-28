import { LOGO_URL } from "@tanwir/shared/brand";
import { renderNewsletter } from "@tanwir/shared/newsletter";
import type { EmailLayout } from "@tanwir/shared/types/email";

export function wrapBrandedEmail(bodyHtml: string, layout: EmailLayout = "standard"): string {
  if (layout === "newsletter") return renderNewsletter(bodyHtml);
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 5px;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${LOGO_URL}" alt="Tanwir Institute Logo" style="max-width: 300px; height: auto;">
      </div>
      <div style="color: #1a1d23; font-size: 15px; line-height: 1.6;">
        ${bodyHtml}
      </div>
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0 12px;">
      <p style="font-size: 12px; color: #6c757d; text-align: center; margin: 0;">
        Tanwir Institute · <a href="mailto:programs@tanwirinstitute.org" style="color: #6c757d;">programs@tanwirinstitute.org</a>
      </p>
    </div>
  `;
}
