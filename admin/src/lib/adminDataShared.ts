import type { Timestamp } from "firebase/firestore";
import type { WireOp, WireTimestamp } from "@tanwir/shared/firestore";

export const wire = {
  timestamp: (value: Timestamp): WireTimestamp => ({ __ts: value.toMillis() }),
  serverTimestamp: (): WireOp => ({ __op: "serverTimestamp" }),
  deleteField: (): WireOp => ({ __op: "delete" }),
};

export class AdminDataError extends Error {
  constructor(
    message: string,
    readonly status: number | null
  ) {
    super(message);
  }
}

export function isAuthFailure(error: { status: number | null } | null | undefined): boolean {
  return error?.status === 401 || error?.status === 403;
}

interface DatasetState {
  rows: readonly object[] | null;
  error: { message: string; status: number | null } | null;
}

export function datasetStatus(
  signedIn: boolean,
  ...datasets: DatasetState[]
): { loading: boolean; loadError: string | null } {
  const error = datasets.find((d) => d.error)?.error ?? null;
  return {
    loading: !signedIn || datasets.some((d) => d.rows === null),
    loadError: error && !isAuthFailure(error) ? error.message : null,
  };
}
