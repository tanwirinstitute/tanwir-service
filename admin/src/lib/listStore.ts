import { useCallback, useSyncExternalStore } from "react";
import { errorMessage } from "@tanwir/shared/errors";

export type ListState<T> = {
  data: T | null;
  /** True while a user-visible (non-silent) load is in flight, or before the first load finishes. */
  loading: boolean;
  error: string | null;
};

export type RefreshKey = string | number;

export type ReloadOptions = {
  /** Background refresh: don't flip `loading` or clear the current error up front. */
  silent?: boolean;
  /** Drop the current data if this load fails. */
  clearDataOnError?: boolean;
};

export type ListStore<T> = {
  get: () => ListState<T>;
  getServer: () => ListState<T>;
  /** Subscribing kicks off a load for the first subscriber, or whenever `key` changes. */
  subscribe: (listener: () => void, key?: RefreshKey) => () => void;
  reload: (options?: ReloadOptions) => Promise<void>;
};

type StoreOptions<T> = {
  /** While this returns true for the latest data (and someone is subscribed), reload silently every `pollMs`. */
  pollWhile?: (data: T) => boolean;
  pollMs?: number;
};

const INITIAL = { data: null, loading: true, error: null } as const;

/**
 * Tiny external store for a remotely loaded value, read with `useSyncExternalStore`.
 * Data is kept between mounts (stale-while-revalidate): a remount shows the cached
 * value immediately and refreshes it in the background.
 */
export function createListStore<T>(fetcher: () => Promise<T>, options: StoreOptions<T> = {}): ListStore<T> {
  let state: ListState<T> = INITIAL;
  const listeners = new Set<() => void>();
  let seq = 0;
  let inFlight = false;
  let lastKey: RefreshKey | undefined;
  let hasKey = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const set = (patch: Partial<ListState<T>>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  const syncPolling = () => {
    const { pollWhile, pollMs } = options;
    const want = !!pollWhile && !!pollMs && listeners.size > 0 && state.data !== null && pollWhile(state.data);
    if (want && !timer) {
      timer = setInterval(() => void reload({ silent: true }), pollMs);
    } else if (!want && timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const reload = async ({ silent = false, clearDataOnError = false }: ReloadOptions = {}) => {
    const id = ++seq;
    inFlight = true;
    if (!silent) set({ loading: true, error: null });
    try {
      const data = await fetcher();
      if (id !== seq) return;
      set({ data, error: null, loading: false });
    } catch (err) {
      if (id !== seq) return;
      set({ error: errorMessage(err), loading: false, ...(clearDataOnError ? { data: null } : {}) });
    } finally {
      if (id === seq) {
        inFlight = false;
        syncPolling();
      }
    }
  };

  const subscribe = (listener: () => void, key?: RefreshKey) => {
    const first = listeners.size === 0;
    listeners.add(listener);
    const keyChanged = hasKey && !Object.is(key, lastKey);
    lastKey = key;
    hasKey = true;
    if (keyChanged || (first && !inFlight)) void reload({ silent: true });
    syncPolling();
    return () => {
      listeners.delete(listener);
      syncPolling();
    };
  };

  return { get: () => state, getServer: () => INITIAL, subscribe, reload };
}

/** Read a list store; changing `key` triggers a background reload. */
export function useListStore<T>(store: ListStore<T>, key?: RefreshKey): ListState<T> {
  const subscribe = useCallback((listener: () => void) => store.subscribe(listener, key), [store, key]);
  return useSyncExternalStore(subscribe, store.get, store.getServer);
}
