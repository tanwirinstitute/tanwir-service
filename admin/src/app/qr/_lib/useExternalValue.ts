"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

export function useClientValue<T extends string | number | boolean>(read: () => T): T | null {
  return useSyncExternalStore(noopSubscribe, read, () => null);
}
