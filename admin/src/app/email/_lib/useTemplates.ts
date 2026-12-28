import { useState } from "react";
import DOMPurify from "dompurify";
import { errorMessage } from "@tanwir/shared/errors";
import { emailTemplateSchema } from "@tanwir/shared/types/email";
import { useListStore } from "@/lib/listStore";
import { saveTemplate, templateStore, type EmailContent } from "./emailApi";
import { newsletter } from "./newsletter";

function cleanBody(html: string) {
  const fragment = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["a", "b", "blockquote", "br", "div", "em", "h1", "h2", "h3", "hr", "i", "img", "li", "ol", "p", "span", "strong", "u", "ul"],
    ALLOWED_ATTR: ["href", "src", "alt", "dir", "lang", "style", "title"],
    RETURN_DOM_FRAGMENT: true,
  });
  if (!fragment) return "";
  const properties = ["color", "background-color", "text-align", "font-weight", "font-style", "text-decoration-line", "font-size", "margin", "padding"];
  for (const node of fragment.querySelectorAll<HTMLElement>("[style]")) {
    const values = properties.map((property) => node.style.getPropertyValue(property));
    node.removeAttribute("style");
    properties.forEach((property, index) => node.style.setProperty(property, values[index]));
  }
  const container = document.createElement("div");
  container.append(fragment);
  return container.innerHTML;
}

export function useTemplates(content: EmailContent, apply: (draft: EmailContent) => void) {
  const { data, error } = useListStore(templateStore);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const saved = data ?? [];

  function load(value: string) {
    if (!value) return;
    const item = value === "builtin" ? newsletter : saved.find((entry) => entry.name === value.slice(6));
    if (!item) return;
    if ((content.subject || content.bodyHtml) && !window.confirm("Replace the current subject and message?")) return;
    apply({ layout: item.layout, subject: item.subject, bodyHtml: item === newsletter ? item.bodyHtml : cleanBody(item.bodyHtml) });
    setName(item === newsletter ? "" : item.name);
    setMessage("");
  }

  async function save() {
    const parsed = emailTemplateSchema.safeParse({ ...content, name });
    if (!parsed.success) {
      setMessage("Enter a name, a subject up to 500 characters and a message up to 200,000 HTML characters.");
      return;
    }
    const template = parsed.data;
    const overwrite = saved.some((entry) => entry.name.toLowerCase() === template.name.toLowerCase());
    if (overwrite && !window.confirm(`Replace “${template.name}” for everyone?`)) return;
    setSaving(true);
    setMessage("");
    try {
      await saveTemplate({ ...template, bodyHtml: cleanBody(template.bodyHtml) }, overwrite);
      setMessage(`Saved “${template.name}”.`);
      await templateStore.reload();
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return { saved, error, name, setName, saving, message, load, save, reload: () => templateStore.reload() };
}

export type Templates = ReturnType<typeof useTemplates> & { layout: EmailContent["layout"]; changeLayout: (value: string) => void };
