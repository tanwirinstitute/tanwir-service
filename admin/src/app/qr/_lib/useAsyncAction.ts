"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "@tanwir/shared/errors";

type ActionState = { status: "idle" } | { status: "busy" } | { status: "error"; message: string };

const IDLE: ActionState = { status: "idle" };

export function useAsyncAction() {
  const [state, setState] = useState<ActionState>(IDLE);

  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setState({ status: "busy" });
    try {
      await action();
      setState(IDLE);
      return true;
    } catch (err) {
      setState({ status: "error", message: errorMessage(err) });
      return false;
    }
  }, []);

  const fail = useCallback((message: string) => setState({ status: "error", message }), []);
  const reset = useCallback(() => setState(IDLE), []);

  return {
    run,
    fail,
    reset,
    busy: state.status === "busy",
    error: state.status === "error" ? state.message : null,
  };
}
