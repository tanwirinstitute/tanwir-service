import { useSyncExternalStore } from "react";
import type { Thrown } from "@tanwir/shared/errors";

export type ResourceSnapshot<T> = {
  data: T | null;
  error: { value: Thrown } | null;
};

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

export function useMountedResource<T>(resource: ReturnType<typeof createMountedResource<T>>): ResourceSnapshot<T> {
  return useSyncExternalStore(resource.subscribe, resource.getSnapshot, resource.getServerSnapshot);
}
