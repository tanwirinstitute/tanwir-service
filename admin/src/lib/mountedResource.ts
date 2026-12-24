import type { Thrown } from "@tanwir/shared/errors";

export type ResourceSnapshot<T> = {
  data: T | null;
  error: { value: Thrown } | null;
};

/**
 * A tiny external store for `useSyncExternalStore` that loads data while at
 * least one component is subscribed. The load starts when the first subscriber
 * attaches (after commit, so never on the server) and the store resets when the
 * last one detaches, so every fresh mount refetches. `update` lets callers
 * mutate the loaded data locally (e.g. after create/delete calls).
 */
export function createMountedResource<T>(load: () => Promise<T>) {
  const initial: ResourceSnapshot<T> = { data: null, error: null };
  let snapshot = initial;
  let generation = 0;
  const listeners = new Set<() => void>();

  function set(next: ResourceSnapshot<T>) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    if (listeners.size === 1) {
      const current = ++generation;
      load().then(
        (data) => {
          if (current === generation) set({ data, error: null });
        },
        (value: Thrown) => {
          if (current === generation) set({ ...snapshot, error: { value } });
        }
      );
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        generation++;
        snapshot = initial;
      }
    };
  }

  return {
    subscribe,
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    update(fn: (data: T | null) => T) {
      set({ ...snapshot, data: fn(snapshot.data) });
    },
  };
}
