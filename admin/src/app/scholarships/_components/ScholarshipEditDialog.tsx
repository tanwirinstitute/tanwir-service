"use client";

import type { FormEvent } from "react";
import { Alert, Button, IconButton, IconClose } from "@/components/ui";
import { describeProvenance, isReviewOutOfScope } from "../_lib/scholarshipForm";
import type { ScholarshipWithId } from "../_lib/scholarships";
import { useScholarshipEditor } from "../_lib/useScholarshipEditor";
import ScholarshipFormFields from "./ScholarshipFormFields";

export default function ScholarshipEditDialog({
  record,
  onClose,
}: {
  record: ScholarshipWithId;
  onClose: () => void;
}) {
  const editor = useScholarshipEditor(record, onClose);
  const provenance = describeProvenance(record);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void editor.submit();
  }

  return (
    <div
      className="ec-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) editor.requestClose();
      }}
    >
      <div className="sch-dialog" role="dialog" aria-modal="true" aria-labelledby="sch-dialog-title">
        <form onSubmit={handleSubmit} noValidate>
          <header className="sch-dialog-head">
            <div>
              <h2 id="sch-dialog-title">Edit application</h2>
              {provenance && <p className="sch-dialog-meta">{provenance}</p>}
            </div>
            <IconButton variant="ghost" label="Close" onClick={editor.requestClose}>
              <IconClose />
            </IconButton>
          </header>

          <div className="sch-dialog-body">
            {editor.error && <Alert>{editor.error}</Alert>}
            <ScholarshipFormFields
              form={editor.form}
              setText={editor.setText}
              setField={editor.setField}
              reviewOutOfScope={isReviewOutOfScope(editor.form)}
            />
          </div>

          <footer className="sch-dialog-foot">
            {editor.confirmingDiscard ? (
              <>
                <p className="sch-discard-prompt">Discard your changes?</p>
                <Button onClick={editor.keepEditing}>Keep editing</Button>
                <Button variant="danger" onClick={onClose}>
                  Discard
                </Button>
              </>
            ) : (
              <>
                {editor.dirty && <p className="sch-dirty-note">Unsaved changes</p>}
                <Button onClick={editor.requestClose} disabled={editor.saving}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={editor.saving} disabled={!editor.dirty}>
                  {editor.saving ? "Saving…" : "Save changes"}
                </Button>
              </>
            )}
          </footer>
        </form>
      </div>
    </div>
  );
}
