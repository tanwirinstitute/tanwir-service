export function renderNewsletter(bodyHtml: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3efe5" style="border-collapse:collapse">
    <tr><td align="center" style="padding:20px 3%">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#fffefa" style="max-width:640px;border-collapse:collapse">
        <tr><td align="center" bgcolor="#123f38" style="padding:32px 12px;border-top:5px solid #c49b55">
          <div style="font:600 12px/1.5 Arial,sans-serif;letter-spacing:3px;color:#f0d59b">TANWIR INSTITUTE</div>
          <div style="font:normal 36px/1.25 Georgia,serif;color:#fffefa;margin:8px 0 14px">Newsletter</div>
          <div style="font:18px/1 Georgia,serif;color:#e0be7b">─ &nbsp;✦&nbsp; ─</div>
        </td></tr>
        <tr><td align="left" style="padding:18px 7% 26px;font:16px/1.65 Georgia,serif;color:#233b36;overflow-wrap:anywhere">
          ${bodyHtml}
        </td></tr>
        <tr><td align="center" bgcolor="#123f38" style="border-top:3px solid #c49b55;padding:22px 8px;color:#fffefa;font:14px/1.8 Arial,sans-serif">
          Tanwir Institute<br>
          <a href="mailto:programs@tanwirinstitute.org" style="color:#f0d59b">programs@tanwirinstitute.org</a>
        </td></tr>
      </table>
    </td></tr>
  </table>`;
}
