"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { audienceSchema, type Audience, type Recipient } from "@tanwir/shared/types/email";
import { createDebouncedQueryStore } from "./debouncedQuery";
import { fetchRecipients } from "./emailApi";

const PREVIEW_DEBOUNCE_MS = 350;

const previewStore = createDebouncedQueryStore<Recipient[]>(PREVIEW_DEBOUNCE_MS);

export interface RecipientPreview {
  recipients: Recipient[] | null;
  loading: boolean;
  error: string | null;
}

export function useRecipientPreview(audience: Audience | null): RecipientPreview {
  const key = audience ? JSON.stringify(audience) : null;
  const query = useMemo(
    () => (key === null ? null : { key, run: () => fetchRecipients(audienceSchema.parse(JSON.parse(key))) }),
    [key]
  );
  const subscribe = useCallback((listener: () => void) => previewStore.subscribe(listener, query), [query]);
  const { data, loading, error } = useSyncExternalStore(subscribe, previewStore.get, previewStore.getServer);
  return { recipients: data, loading, error };
}
