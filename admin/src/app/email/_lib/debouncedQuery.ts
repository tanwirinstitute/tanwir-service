import { errorMessage } from "@tanwir/shared/errors";

export type QueryState<T> = {
  key: string | null;
  data: T | null;
  loading: boolean;
  error: string | null;
};

export type Query<T> = { key: string; run: () => Promise<T> };

export type DebouncedQueryStore<T> = {
  get: () => QueryState<T>;
  getServer: () => QueryState<T>;
  subscribe: (listener: () => void, query: Query<T> | null) => () => void;
};

const IDLE = { key: null, data: null, loading: false, error: null } as const;

export function createDebouncedQueryStore<T>(debounceMs: number): DebouncedQueryStore<T> {
  let state: QueryState<T> = IDLE;
  const listeners = new Set<() => void>();
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let requestedKey: string | null = null;

  const set = (next: QueryState<T>) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    seq += 1;
  };

  const start = (query: Query<T> | null) => {
    cancel();
    const id = seq;
    requestedKey = query?.key ?? null;
    if (!query) {
      set(IDLE);
      return;
    }
    set({ key: query.key, data: state.data, loading: true, error: null });
    timer = setTimeout(async () => {
      timer = null;
      try {
        const data = await query.run();
        if (id === seq) set({ key: query.key, data, loading: false, error: null });
      } catch (err) {
        if (id === seq) set({ key: query.key, data: null, loading: false, error: errorMessage(err) });
      }
    }, debounceMs);
  };

  const subscribe = (listener: () => void, query: Query<T> | null) => {
    const first = listeners.size === 0;
    listeners.add(listener);
    const key = query?.key ?? null;
    if (key !== requestedKey || (first && query)) start(query);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) cancel();
    };
  };

  return { get: () => state, getServer: () => IDLE, subscribe };
}
