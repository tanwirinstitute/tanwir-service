"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ScholarshipTextKey } from "@tanwir/shared/types/scholarship";
import { updateScholarship } from "@/lib/adminDataClient";
import {
  buildScholarshipPatch,
  isFormDirty,
  saveErrorMessage,
  toFormState,
  validateScholarshipForm,
  type ScholarshipFormState,
} from "./scholarshipForm";
import type { ScholarshipWithId } from "./scholarships";

type Phase =
  | { step: "editing"; error: string | null }
  | { step: "saving" }
  | { step: "confirm-discard"; error: string | null };

export function useScholarshipEditor(record: ScholarshipWithId, onClose: () => void) {
  const initial = useMemo(() => toFormState(record), [record]);
  const [form, setForm] = useState<ScholarshipFormState>(initial);
  const [phase, setPhase] = useState<Phase>({ step: "editing", error: null });

  const dirty = isFormDirty(form, initial);
  const saving = phase.step === "saving";

  const requestClose = useCallback(() => {
    if (phase.step === "saving") return;
    if (dirty) setPhase({ step: "confirm-discard", error: phase.error });
    else onClose();
  }, [dirty, onClose, phase]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requestClose]);

  async function submit() {
    if (saving) return;
    const invalid = validateScholarshipForm(form, initial);
    if (invalid) return setPhase({ step: "editing", error: invalid });
    const patch = buildScholarshipPatch(form, initial, record);
    if (!patch) return onClose();
    setPhase({ step: "saving" });
    try {
      await updateScholarship(record.id, patch);
      onClose();
    } catch (cause) {
      console.error(`Failed to save scholarship ${record.id}:`, cause);
      setPhase({ step: "editing", error: saveErrorMessage(cause) });
    }
  }

  return {
    form,
    setText: (key: ScholarshipTextKey, value: string) =>
      setForm((prev) => ({ ...prev, text: { ...prev.text, [key]: value } })),
    setField: <K extends Exclude<keyof ScholarshipFormState, "text">>(key: K, value: ScholarshipFormState[K]) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    dirty,
    saving,
    error: phase.step === "saving" ? null : phase.error,
    confirmingDiscard: phase.step === "confirm-discard",
    keepEditing: () => setPhase({ step: "editing", error: phase.step === "saving" ? null : phase.error }),
    requestClose,
    submit,
  };
}

export type ScholarshipEditor = ReturnType<typeof useScholarshipEditor>;
