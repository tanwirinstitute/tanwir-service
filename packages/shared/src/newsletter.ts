import { LOGO_URL } from "./brand";

const FONT = "Helvetica,Arial,sans-serif";

const ELEMENT_STYLES: Record<string, string> = {
  h1: "margin:0 0 16px;font-size:26px;line-height:1.3;font-weight:700;color:#1f2a27",
  h2: "margin:32px 0 12px;padding:28px 0 0;border-top:1px solid #e3e7e5;font-size:20px;line-height:1.35;font-weight:700;color:#1d5c4d",
  h3: "margin:24px 0 8px;font-size:17px;line-height:1.4;font-weight:700;color:#1f2a27",
  p: "margin:0 0 16px",
  ul: "margin:0 0 16px;padding:0 0 0 22px",
  ol: "margin:0 0 16px;padding:0 0 0 22px",
  li: "margin:0 0 8px",
  blockquote: "margin:28px 0;padding:24px 24px 8px;background-color:#f5f8f7;text-align:center",
  a: "color:#1d5c4d;text-decoration:underline",
  img: "max-width:100%;height:auto",
  hr: "margin:28px 0;border:0;border-top:1px solid #e3e7e5",
};

const STYLED_TAG = new RegExp(
  `<(${Object.keys(ELEMENT_STYLES).join("|")})(?=[\\s/>])((?:"[^"]*"|'[^']*'|[^"'>])*)>`,
  "gi"
);
const STYLE_ATTRIBUTE = /\sstyle=(["'])/i;

function withElementStyles(html: string): string {
  return html.replace(STYLED_TAG, (_match, tag: string, attributes: string) => {
    const defaults = ELEMENT_STYLES[tag.toLowerCase()];
    const styled = STYLE_ATTRIBUTE.test(attributes)
      ? attributes.replace(STYLE_ATTRIBUTE, (_attribute, quote: string) => ` style=${quote}${defaults};`)
      : ` style="${defaults}"${attributes}`;
    return `<${tag}${styled}>`;
  });
}

export function renderNewsletter(bodyHtml: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f5f4" style="border-collapse:collapse">
    <tr><td align="center" style="padding:24px 3%">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;border-collapse:collapse">
        <tr><td style="padding:28px 7% 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
            <tr>
              <td align="left" valign="middle" style="padding:0 0 24px;border-bottom:2px solid #1d5c4d">
                <img src="${LOGO_URL}?format=500w" alt="Tanwir Institute" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0">
              </td>
              <td align="right" valign="middle" style="padding:0 0 24px 12px;border-bottom:2px solid #1d5c4d;font:14px/1.4 ${FONT};color:#5c6966">Newsletter</td>
            </tr>
          </table>
        </td></tr>
        <tr><td align="left" style="padding:28px 7% 24px;font:16px/1.6 ${FONT};color:#2f3a37;overflow-wrap:anywhere">
          ${withElementStyles(bodyHtml)}
        </td></tr>
        <tr><td align="left" bgcolor="#f9faf9" style="padding:24px 7%;border-top:1px solid #e3e7e5;font:13px/1.6 ${FONT};color:#5c6966">
          <strong style="color:#2f3a37">Tanwir Institute</strong><br>
          Questions? Contact us at <a href="mailto:programs@tanwirinstitute.org" style="color:#1d5c4d">programs@tanwirinstitute.org</a>
        </td></tr>
      </table>
    </td></tr>
  </table>`;
}
