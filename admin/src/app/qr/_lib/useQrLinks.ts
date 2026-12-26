"use client";

import { useCallback, useMemo } from "react";
import { errorMessage } from "@tanwir/shared/errors";
import type { CreateQrLinkRequest, QrLinkRecord, UpdateQrLinkRequest } from "@tanwir/shared/types/qr";
import { createMountedResource } from "@/lib/mountedResource";
import { createQrLink, deleteQrLink, listQrLinks, updateQrLink } from "./qrApi";
import { loadTanwirLogoDataUri } from "./qrFiles";
import { qrLinkBase } from "./qr";
import { useMountedResource } from "@/lib/mountedResource";
import { useClientValue } from "./useExternalValue";

const linksResource = createMountedResource(listQrLinks);
const logoResource = createMountedResource(loadTanwirLogoDataUri);

function readLinkBase(): string {
  return qrLinkBase(process.env.NEXT_PUBLIC_QR_ORIGIN || window.location.origin);
}

export type QrLinkItem = { link: QrLinkRecord; url: string };

export type QrLinkActions = {
  updateLink: (slug: string, request: UpdateQrLinkRequest) => Promise<void>;
  deleteLink: (slug: string) => Promise<void>;
};

export function useQrLinks() {
  const linksState = useMountedResource(linksResource);
  const tanwirLogo = useMountedResource(logoResource).data;
  const linkBase = useClientValue(readLinkBase);

  const links = linksState.data;
  const items = useMemo<QrLinkItem[] | null>(
    () => (links && linkBase !== null ? links.map((link) => ({ link, url: `${linkBase}${link.slug}` })) : null),
    [links, linkBase]
  );

  const createLink = useCallback(async (request: CreateQrLinkRequest) => {
    const created = await createQrLink(request);
    linksResource.update((prev) => [created, ...(prev ?? [])]);
  }, []);

  const updateLink = useCallback(async (slug: string, request: UpdateQrLinkRequest) => {
    const updated = await updateQrLink(slug, request);
    linksResource.update((prev) => (prev ?? []).map((l) => (l.slug === updated.slug ? updated : l)));
  }, []);

  const deleteLink = useCallback(async (slug: string) => {
    await deleteQrLink(slug);
    linksResource.update((prev) => (prev ?? []).filter((l) => l.slug !== slug));
  }, []);

  return {
    items,
    loadError: linksState.error ? errorMessage(linksState.error.value) : null,
    tanwirLogo,
    linkBase,
    createLink,
    updateLink,
    deleteLink,
  };
}
