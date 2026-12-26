"use client";

import { useId, useState, type FormEvent } from "react";
import { DEFAULT_QR_DESIGN, type QrDesign } from "@tanwir/shared/qrDesign";
import type { CreateQrLinkRequest } from "@tanwir/shared/types/qr";
import { Alert, Button, Field, FormStack, TextInput } from "@/components/ui";
import { DRAFT_SLUG_PLACEHOLDER } from "../_lib/qr";
import { useAsyncAction } from "../_lib/useAsyncAction";
import QrDesignEditor from "./QrDesignEditor";
import QrPreview from "./QrPreview";

export default function QrCreateForm({
  linkBase,
  tanwirLogo,
  onCreate,
}: {
  linkBase: string | null;
  tanwirLogo: string | null;
  onCreate: (request: CreateQrLinkRequest) => Promise<void>;
}) {
  const [label, setLabel] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [design, setDesign] = useState<QrDesign>(DEFAULT_QR_DESIGN);
  const create = useAsyncAction();
  const fieldId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const created = await create.run(() => onCreate({ label, targetUrl, slug: customSlug.trim() || undefined, design }));
    if (created) {
      setLabel("");
      setTargetUrl("");
      setCustomSlug("");
    }
  }

  return (
    <section className="ec-panel qr-create-panel">
      <h2 className="qr-panel-title">New QR code</h2>
      {linkBase !== null && (
        <QrPreview
          url={`${linkBase}${customSlug.trim() || DRAFT_SLUG_PLACEHOLDER}`}
          design={design}
          tanwirLogo={tanwirLogo}
          className="qr-draft-preview"
        />
      )}
      <FormStack gap="sm" onSubmit={submit}>
        <Field label="Label" htmlFor={`${fieldId}-label`}>
          <TextInput
            id={`${fieldId}-label`}
            value={label}
            onValueChange={setLabel}
            placeholder="Fall Open House flyer"
            required
            disabled={create.busy}
          />
        </Field>
        <Field label="Destination URL" htmlFor={`${fieldId}-url`}>
          <TextInput
            id={`${fieldId}-url`}
            type="url"
            value={targetUrl}
            onValueChange={setTargetUrl}
            placeholder="https://tanwir.institute/…"
            required
            disabled={create.busy}
          />
        </Field>
        <Field
          label="Custom slug (optional)"
          htmlFor={`${fieldId}-slug`}
          hint="The code encodes a permanent tanwir link — change its destination any time without reprinting."
        >
          <TextInput
            id={`${fieldId}-slug`}
            value={customSlug}
            onValueChange={setCustomSlug}
            placeholder="auto-generated if empty"
            pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
            title="Lowercase letters, numbers and hyphens"
            disabled={create.busy}
          />
        </Field>
        <QrDesignEditor design={design} onChange={setDesign} disabled={create.busy} />
        {create.error && <Alert>{create.error}</Alert>}
        <Button type="submit" variant="primary" block loading={create.busy}>
          {create.busy ? "Generating…" : "Generate QR code"}
        </Button>
      </FormStack>
    </section>
  );
}
