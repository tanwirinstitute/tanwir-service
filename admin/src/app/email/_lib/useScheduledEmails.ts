"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "@tanwir/shared/errors";
import type { ScheduledEmail } from "@tanwir/shared/types/scheduledEmail";
import { useListStore } from "@/lib/listStore";
import { cancelScheduledEmail, scheduledStore } from "./emailApi";

type CancelState = { status: "idle"; error: string | null } | { status: "cancelling"; id: string };
const CANCEL_IDLE: CancelState = { status: "idle", error: null };

export function useScheduledEmails() {
  const { data: scheduled, loading, error: loadError } = useListStore(scheduledStore);
  const [cancelState, setCancelState] = useState<CancelState>(CANCEL_IDLE);

  const refresh = useCallback(() => {
    setCancelState(CANCEL_IDLE);
    void scheduledStore.reload();
  }, []);

  const cancel = useCallback(
    async (email: ScheduledEmail) => {
      setCancelState({ status: "cancelling", id: email.id });
      try {
        await cancelScheduledEmail(email.id);
        refresh();
      } catch (err) {
        setCancelState({ status: "idle", error: errorMessage(err) });
      }
    },
    [refresh]
  );

  return {
    scheduled,
    loading,
    error: (cancelState.status === "idle" ? cancelState.error : null) ?? loadError,
    cancellingId: cancelState.status === "cancelling" ? cancelState.id : null,
    refresh,
    cancel,
  };
}
