"use client";

import { useState } from "react";
import type { QrLinkRecord } from "@tanwir/shared/types/qr";
import { formatDate } from "@/lib/format";
import { Alert, Button, IconButton, IconCheck, IconCopy, IconDownload, IconPencil, IconTrash } from "@/components/ui";
import { downloadQrCode } from "../_lib/qrFiles";
import { useAsyncAction } from "../_lib/useAsyncAction";
import { IconScan } from "./icons";
import QrPreview from "./QrPreview";

const COPIED_FEEDBACK_MS = 1600;

export default function QrLinkView({
  link,
  url,
  tanwirLogo,
  onEdit,
  onDelete,
}: {
  link: QrLinkRecord;
  url: string;
  tanwirLogo: string | null;
  onEdit: () => void;
  onDelete: (slug: string) => Promise<void>;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const action = useAsyncAction();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    } catch {
      action.fail("Couldn't copy — copy the link manually");
    }
  }

  function download(format: "svg" | "png") {
    void action.run(() => downloadQrCode({ url, slug: link.slug, design: link.design, tanwirLogo }, format));
  }

  async function confirmDelete() {
    const deleted = await action.run(() => onDelete(link.slug));
    if (!deleted) setConfirmingDelete(false);
  }

  return (
    <article className="ec-panel qr-card">
      <QrPreview url={url} design={link.design} tanwirLogo={tanwirLogo} className="qr-card-preview" />

      <div className="qr-card-body">
        <h2 className="qr-card-title">{link.label}</h2>

        <div className="qr-card-url">
          <code>{url}</code>
          <IconButton variant="ghost" size="sm" label="Copy QR link" onClick={copyLink}>
            {copied ? <IconCheck className="qr-icon ok" /> : <IconCopy />}
          </IconButton>
        </div>

        <p className="qr-card-target">
          Redirects to{" "}
          <a href={link.targetUrl} target="_blank" rel="noopener noreferrer">
            {link.targetUrl}
          </a>
        </p>

        <p className="qr-card-meta">
          <IconScan className="qr-meta-icon" />
          {link.scanCount} scan{link.scanCount === 1 ? "" : "s"}
          {link.lastScannedAt ? ` · last ${formatDate(link.lastScannedAt)}` : ""}
          {` · created ${formatDate(link.createdAt)}`}
        </p>

        {action.error && <Alert>{action.error}</Alert>}

        {confirmingDelete ? (
          <div className="qr-card-actions">
            <span className="qr-confirm-text">Delete? Printed codes will stop working.</span>
            <Button variant="danger" size="sm" onClick={confirmDelete} loading={action.busy}>
              {action.busy ? "Deleting…" : "Delete"}
            </Button>
            <Button size="sm" onClick={() => setConfirmingDelete(false)} disabled={action.busy}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="qr-card-actions">
            <Button size="sm" icon={<IconDownload />} onClick={() => download("png")}>
              PNG
            </Button>
            <Button size="sm" icon={<IconDownload />} onClick={() => download("svg")}>
              SVG
            </Button>
            <Button size="sm" icon={<IconPencil />} onClick={onEdit}>
              Edit
            </Button>
            <IconButton variant="ghost" size="sm" label="Delete QR link" onClick={() => setConfirmingDelete(true)}>
              <IconTrash />
            </IconButton>
          </div>
        )}
      </div>
    </article>
  );
}
