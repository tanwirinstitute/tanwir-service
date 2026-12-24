"use client";

import { useCallback, useId, useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import SignOutButton from "../SignOutButton";
import { buildTanwirQrSvg, tanwirQrPng } from "./tanwirQr";
import QrDesignEditor, { resolveQrLogo } from "./QrDesignEditor";
import { DEFAULT_QR_DESIGN, type QrDesign } from "@tanwir/shared/qrDesign";
import { qrLinkRecordSchema, type QrLinkRecord } from "@tanwir/shared/types/qr";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";
import { apiRequest } from "@/lib/tanwirApiClient";
import { createMountedResource } from "@/lib/mountedResource";
import {
  Alert,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Hint,
  IconButton,
  IconCheck,
  IconCopy,
  IconDownload,
  FormStack,
  IconPencil,
  IconTrash,
  Loading,
  Stack,
  TextInput,
  type IconProps,
} from "@/components/ui";





function IconScan({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8V5.5A1.5 1.5 0 015.5 4H8" />
      <path d="M16 4h2.5A1.5 1.5 0 0120 5.5V8" />
      <path d="M20 16v2.5a1.5 1.5 0 01-1.5 1.5H16" />
      <path d="M8 20H5.5A1.5 1.5 0 014 18.5V16" />
      <line x1="4" y1="12" x2="20" y2="12" />
    </svg>
  );
}

const qrApiResponseSchema = z.object({
  links: z.array(qrLinkRecordSchema).optional(),
  link: qrLinkRecordSchema.optional(),
});
type QrApiResponse = z.infer<typeof qrApiResponseSchema>;

function callApi(path: string, init?: RequestInit): Promise<QrApiResponse> {
  return apiRequest(path, qrApiResponseSchema, init);
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function shortUrl(slug: string): string {
  const origin = process.env.NEXT_PUBLIC_QR_ORIGIN || window.location.origin;
  return `${origin.replace(/\/$/, "")}/qr/${slug}`;
}

const noopSubscribe = () => () => {};

const linksResource = createMountedResource(async () => (await callApi("/api/qr-codes")).links ?? []);

const logoResource = createMountedResource(async () => {
  const res = await fetch("/logo.webp");
  if (!res.ok) throw new Error("logo fetch failed");
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("logo read failed"));
    reader.onerror = () => reject(new Error("logo read failed"));
    reader.readAsDataURL(blob);
  });
});

function QrPreview({
  url,
  design,
  tanwirLogo,
  className,
}: {
  url: string;
  design: QrDesign;
  tanwirLogo: string | null;
  className?: string;
}) {
  const svg = useMemo(
    () => buildTanwirQrSvg(url, { design, logoDataUri: resolveQrLogo(design, tanwirLogo) }),
    [url, design, tanwirLogo]
  );
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function QrLinkCard({
  link,
  tanwirLogo,
  onUpdated,
  onDeleted,
}: {
  link: QrLinkRecord;
  tanwirLogo: string | null;
  onUpdated: (link: QrLinkRecord) => void;
  onDeleted: (slug: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(link.label);
  const [targetUrl, setTargetUrl] = useState(link.targetUrl);
  const [design, setDesign] = useState<QrDesign>(link.design);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const url = shortUrl(link.slug);
  const fieldId = useId();

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Couldn't copy — copy the link manually");
    }
  }, [url]);

  const download = useCallback(
    async (format: "svg" | "png") => {
      setError(null);
      try {
        const svg = buildTanwirQrSvg(url, { design: link.design, logoDataUri: resolveQrLogo(link.design, tanwirLogo) });
        const blob =
          format === "svg" ? new Blob([svg], { type: "image/svg+xml" }) : await tanwirQrPng(svg);
        triggerDownload(blob, `tanwir-qr-${link.slug}.${format}`);
      } catch (err) {
        setError(errorMessage(err));
      }
    },
    [url, link.design, tanwirLogo, link.slug]
  );

  async function saveEdits() {
    setBusy(true);
    setError(null);
    try {
      const body = await callApi(`/api/qr-codes/${encodeURIComponent(link.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, targetUrl, design }),
      });
      if (body.link) onUpdated(body.link);
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      await callApi(`/api/qr-codes/${encodeURIComponent(link.slug)}`, { method: "DELETE" });
      onDeleted(link.slug);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
      setConfirmingDelete(false);
    }
  }

  return (
    <article className={`ec-panel qr-card${editing ? " editing" : ""}`}>
      <QrPreview url={url} design={editing ? design : link.design} tanwirLogo={tanwirLogo} className="qr-card-preview" />

      <div className="qr-card-body">
        {editing ? (
          <Stack gap="sm">
            <Field label="Label" htmlFor={`${fieldId}-label`}>
              <TextInput id={`${fieldId}-label`} value={label} onValueChange={setLabel} disabled={busy} />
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
                disabled={busy}
                placeholder="https://…"
              />
            </Field>
            <QrDesignEditor design={design} onChange={setDesign} disabled={busy} />
            {design !== link.design && (
              <Hint>Design changes apply to new downloads — copies already printed keep their look.</Hint>
            )}
            {error && <Alert>{error}</Alert>}
            <div className="qr-card-actions">
              <Button variant="primary" size="sm" onClick={saveEdits} loading={busy} icon={<IconCheck />}>
                {busy ? "Saving…" : "Save"}
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setLabel(link.label);
                  setTargetUrl(link.targetUrl);
                  setDesign(link.design);
                  setError(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </Stack>
        ) : (
          <>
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

            {error && <Alert>{error}</Alert>}

            {confirmingDelete ? (
              <div className="qr-card-actions">
                <span className="qr-confirm-text">Delete? Printed codes will stop working.</span>
                <Button variant="danger" size="sm" onClick={confirmDelete} loading={busy}>
                  {busy ? "Deleting…" : "Delete"}
                </Button>
                <Button size="sm" onClick={() => setConfirmingDelete(false)} disabled={busy}>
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
                <Button
                  size="sm"
                  icon={<IconPencil />}
                  onClick={() => {
                    setDesign(link.design);
                    setEditing(true);
                  }}
                >
                  Edit
                </Button>
                <IconButton variant="ghost" size="sm" label="Delete QR link" onClick={() => setConfirmingDelete(true)}>
                  <IconTrash />
                </IconButton>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  );
}

export default function QrConsoleClient() {
  const linksState = useSyncExternalStore(
    linksResource.subscribe,
    linksResource.getSnapshot,
    linksResource.getServerSnapshot
  );
  const links = linksState.data;
  const loadError = linksState.error ? errorMessage(linksState.error.value) : null;
  const tanwirLogo = useSyncExternalStore(
    logoResource.subscribe,
    logoResource.getSnapshot,
    logoResource.getServerSnapshot
  ).data;

  const [label, setLabel] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [design, setDesign] = useState<QrDesign>(DEFAULT_QR_DESIGN);
  const previewOrigin = useSyncExternalStore(
    noopSubscribe,
    () => shortUrl(""),
    () => null
  );
  const [creating, setCreating] = useState(false);
  const fieldId = useId();
  const [createError, setCreateError] = useState<string | null>(null);

  async function createLink(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const body = await callApi("/api/qr-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          targetUrl,
          slug: customSlug.trim() || undefined,
          design,
        }),
      });
      const created = body.link;
      if (created) linksResource.update((prev) => [created, ...(prev ?? [])]);
      setLabel("");
      setTargetUrl("");
      setCustomSlug("");
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link href="/" className="brand brand-link">
          <Image src="/logo.webp" alt="Tanwir Institute" width={37} height={40} className="brand-logo" priority />
          <div>
            <h1>QR Codes</h1>
            <p className="dashboard-subtitle">Branded QR codes with editable destinations</p>
          </div>
        </Link>
        <SignOutButton />
      </header>

      <div className="qr-layout">
        <section className="ec-panel qr-create-panel">
          <h2 className="qr-panel-title">New QR code</h2>
          {previewOrigin !== null && (
            <QrPreview
              url={`${previewOrigin}${customSlug.trim() || "xxxxxxx"}`}
              design={design}
              tanwirLogo={tanwirLogo}
              className="qr-draft-preview"
            />
          )}
          <FormStack gap="sm" onSubmit={createLink}>
            <Field label="Label" htmlFor={`${fieldId}-label`}>
              <TextInput
                id={`${fieldId}-label`}
                value={label}
                onValueChange={setLabel}
                placeholder="Fall Open House flyer"
                required
                disabled={creating}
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
                disabled={creating}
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
                disabled={creating}
              />
            </Field>
            <QrDesignEditor design={design} onChange={setDesign} disabled={creating} />
            {createError && <Alert>{createError}</Alert>}
            <Button type="submit" variant="primary" block loading={creating}>
              {creating ? "Generating…" : "Generate QR code"}
            </Button>
          </FormStack>
        </section>

        <section className="qr-list">
          {loadError && <ErrorState title="Couldn't load QR codes">{loadError}</ErrorState>}

          {!links && !loadError && (
            <Loading>Loading QR codes…</Loading>
          )}

          {links && links.length === 0 && (
            <EmptyState icon={<IconScan className="empty-icon" />} title="No QR codes yet">
              Generate your first code with the form — it&apos;ll appear here ready to download.
            </EmptyState>
          )}

          {links &&
            links.map((link) => (
              <QrLinkCard
                key={link.slug}
                link={link}
                tanwirLogo={tanwirLogo}
                onUpdated={(updated) => linksResource.update((prev) => (prev ?? []).map((l) => (l.slug === updated.slug ? updated : l)))}
                onDeleted={(slug) => linksResource.update((prev) => (prev ?? []).filter((l) => l.slug !== slug))}
              />
            ))}
        </section>
      </div>
    </main>
  );
}
