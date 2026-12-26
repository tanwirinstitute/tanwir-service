import type { FirestoreTimestamp } from "@tanwir/shared/firestore";

export type DateInput = string | number | Date | FirestoreTimestamp | null | undefined;

export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date =
    typeof value === "object" && !(value instanceof Date) && "toDate" in value ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: DateInput, fallback = "—"): string {
  const date = toDate(value);
  return date ? date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : fallback;
}

export type DateTimeOptions = {
  year?: boolean;
  weekday?: "short" | "long";
  month?: "short" | "long";
};

export function formatDateTime(value: DateInput, options: DateTimeOptions = {}, fallback = "—"): string {
  const date = toDate(value);
  if (!date) return fallback;
  return date.toLocaleString(undefined, {
    weekday: options.weekday,
    month: options.month ?? "short",
    day: "numeric",
    year: options.year ? "numeric" : undefined,
    hour: "numeric",
    minute: "2-digit",
  });
}

const pad = (value: number) => String(value).padStart(2, "0");

export function toDateInputValue(value: DateInput): string {
  const date = toDate(value);
  return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : "";
}

export function toDateTimeInputValue(value: DateInput): string {
  const date = toDate(value);
  return date ? `${toDateInputValue(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}` : "";
}

export function formatMoney(value: number, { cents = true }: { cents?: boolean } = {}): string {
  return value.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    ...(cents ? {} : { maximumFractionDigits: 0 }),
  });
}
