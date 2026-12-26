"use client";

import { useId, useState } from "react";
import type { QrDesign } from "@tanwir/shared/qrDesign";
import type { QrLinkRecord, UpdateQrLinkRequest } from "@tanwir/shared/types/qr";
import { Alert, Button, Field, Hint, IconCheck, Stack, TextInput } from "@/components/ui";
import { useAsyncAction } from "../_lib/useAsyncAction";
import QrDesignEditor from "./QrDesignEditor";
import QrPreview from "./QrPreview";

export default function QrLinkEditor({
  link,
  url,
  tanwirLogo,
  onSave,
  onClose,
}: {
  link: QrLinkRecord;
  url: string;
  tanwirLogo: string | null;
  onSave: (slug: string, request: UpdateQrLinkRequest) => Promise<void>;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(link.label);
  const [targetUrl, setTargetUrl] = useState(link.targetUrl);
  const [design, setDesign] = useState<QrDesign>(link.design);
  const save = useAsyncAction();
  const fieldId = useId();

  async function saveEdits() {
    const saved = await save.run(() => onSave(link.slug, { label, targetUrl, design }));
    if (saved) onClose();
  }

  return (
    <article className="ec-panel qr-card editing">
      <QrPreview url={url} design={design} tanwirLogo={tanwirLogo} className="qr-card-preview" />

      <div className="qr-card-body">
        <Stack gap="sm">
          <Field label="Label" htmlFor={`${fieldId}-label`}>
            <TextInput id={`${fieldId}-label`} value={label} onValueChange={setLabel} disabled={save.busy} />
          </Field>
          <Field
            label="Destination URL"
            htmlFor={`${fieldId}-url`}
            hint="The printed code keeps working — scans will follow the new destination."
          >
            <TextInput
              id={`${fieldId}-url`}
              type="url"
              value={targetUrl}
              onValueChange={setTargetUrl}
              disabled={save.busy}
              placeholder="https://…"
            />
          </Field>
          <QrDesignEditor design={design} onChange={setDesign} disabled={save.busy} />
          {design !== link.design && (
            <Hint>Design changes apply to new downloads — copies already printed keep their look.</Hint>
          )}
          {save.error && <Alert>{save.error}</Alert>}
          <div className="qr-card-actions">
            <Button variant="primary" size="sm" onClick={saveEdits} loading={save.busy} icon={<IconCheck />}>
              {save.busy ? "Saving…" : "Save"}
            </Button>
            <Button size="sm" disabled={save.busy} onClick={onClose}>
              Cancel
            </Button>
          </div>
        </Stack>
      </div>
    </article>
  );
}
