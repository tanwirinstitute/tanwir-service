import type { EmailTemplate } from "@tanwir/shared/types/email";

export const newsletter: EmailTemplate = {
  name: "Newsletter",
  layout: "newsletter",
  subject: "Tanwir Institute Newsletter",
  bodyHtml: `<p>Assalamu alaikum, {{name}}!</p>
<p>Welcome to Tanwir’s monthly newsletter. Here’s what our students have been learning and how you can join us this month.</p>
<blockquote>
<p>Anas ibn Malik reported that the Messenger of Allah ﷺ said,</p>
<p lang="ar" dir="rtl" style="font-size:22px">طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ</p>
<p>“Seeking knowledge is an obligation upon every Muslim.”</p>
<p><em>Sunan Ibn Majah 224</em></p>
</blockquote>
<h2>Prophetic Guidance</h2>
<p>Alhamdulillah, more than 150 students began the spring semester across two cohorts.</p>
<ul><li><strong>Year 1</strong> students are studying the fiqh of worship and the Prophet’s biography.</li><li><strong>Year 2</strong> students are exploring Prophetic living and the fiqh of marriage, finance, and food.</li></ul>
<h2>Quranic Arabic</h2>
<p>Our students are building vocabulary and practicing reading as they learn grammar and morphology through the Fawakih curriculum. We also welcomed Saif Omar, founder and CEO of Fawakih, who shared why he started the program.</p>
<h2>Gatherings of Remembrance</h2>
<p>At our monthly gathering, we recited poetry and nasheeds in praise of the Prophet ﷺ and heard reminders from our scholars.</p>
<p>Each week, we recite evening supplications and read from Imam al-Ghazali’s <em>The Path of Worshipful Servants</em>. Our recent conversations explored how to bring greater attention to our worship.</p>
<h2>Coming up</h2>
<p><strong>Monthly Gathering of Remembrance</strong><br>[Day and date] · [Time]<br>[Location]</p>
<p>We look forward to welcoming you and your family, insha’Allah.</p>
<p>With gratitude,<br>The Tanwir Institute team</p>`,
};
