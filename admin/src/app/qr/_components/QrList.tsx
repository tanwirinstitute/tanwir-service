"use client";

import { useState } from "react";
import { EmptyState, ErrorState, Loading } from "@/components/ui";
import type { QrLinkActions, QrLinkItem } from "../_lib/useQrLinks";
import { IconScan } from "./icons";
import QrLinkEditor from "./QrLinkEditor";
import QrLinkView from "./QrLinkView";

export default function QrList({
  items,
  loadError,
  tanwirLogo,
  actions,
}: {
  items: QrLinkItem[] | null;
  loadError: string | null;
  tanwirLogo: string | null;
  actions: QrLinkActions;
}) {
  return (
    <section className="qr-list">
      {loadError && <ErrorState title="Couldn't load QR codes">{loadError}</ErrorState>}

      {!items && !loadError && <Loading>Loading QR codes…</Loading>}

      {items && items.length === 0 && (
        <EmptyState icon={<IconScan className="empty-icon" />} title="No QR codes yet">
          Generate your first code with the form — it&apos;ll appear here ready to download.
        </EmptyState>
      )}

      {items?.map((item) => (
        <QrLinkCard key={item.link.slug} item={item} tanwirLogo={tanwirLogo} actions={actions} />
      ))}
    </section>
  );
}

function QrLinkCard({ item, tanwirLogo, actions }: { item: QrLinkItem; tanwirLogo: string | null; actions: QrLinkActions }) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <QrLinkEditor
      link={item.link}
      url={item.url}
      tanwirLogo={tanwirLogo}
      onSave={actions.updateLink}
      onClose={() => setEditing(false)}
    />
  ) : (
    <QrLinkView
      link={item.link}
      url={item.url}
      tanwirLogo={tanwirLogo}
      onEdit={() => setEditing(true)}
      onDelete={actions.deleteLink}
    />
  );
}
