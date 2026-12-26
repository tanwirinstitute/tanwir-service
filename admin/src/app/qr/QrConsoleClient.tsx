"use client";

import { PageShell } from "@/components/page";
import { useQrLinks } from "./_lib/useQrLinks";
import QrCreateForm from "./_components/QrCreateForm";
import QrList from "./_components/QrList";

export default function QrConsoleClient() {
  const { items, loadError, tanwirLogo, linkBase, createLink, updateLink, deleteLink } = useQrLinks();

  return (
    <PageShell title="QR Codes" subtitle="Branded QR codes with editable destinations">
      <div className="qr-layout">
        <QrCreateForm linkBase={linkBase} tanwirLogo={tanwirLogo} onCreate={createLink} />
        <QrList items={items} loadError={loadError} tanwirLogo={tanwirLogo} actions={{ updateLink, deleteLink }} />
      </div>
    </PageShell>
  );
}
