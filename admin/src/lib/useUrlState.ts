"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

function writeParam(key: string, value: string, fallback: string): void {
  const params = new URLSearchParams(window.location.search);
  if (value === fallback) params.delete(key);
  else params.set(key, value);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

export function useUrlParam(key: string, fallback?: string): [string, (value: string) => void];
export function useUrlParam<T extends string>(key: string, fallback: T, options: readonly T[]): [T, (value: T) => void];
export function useUrlParam(key: string, fallback = "", options?: readonly string[]): [string, (value: string) => void] {
  const raw = useSearchParams().get(key);
  const value = raw === null ? fallback : options ? (options.find((option) => option === raw) ?? fallback) : raw;
  const setValue = useCallback((next: string) => writeParam(key, next, fallback), [key, fallback]);
  return [value, setValue];
}

export function useUrlFlag(key: string): [boolean, (on: boolean) => void] {
  const [value, setValue] = useUrlParam(key, "");
  const setFlag = useCallback((on: boolean) => setValue(on ? "1" : ""), [setValue]);
  return [value === "1", setFlag];
}
