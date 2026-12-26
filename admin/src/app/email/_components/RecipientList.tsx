import { Alert, Hint, Label } from "@/components/ui";
import type { RecipientPreview } from "../_lib/useRecipientPreview";

export default function RecipientList({ hasSelection, preview }: { hasSelection: boolean; preview: RecipientPreview }) {
  const { recipients, loading, error } = preview;
  return (
    <div className="ec-panel ec-recipients">
      <Label>Recipients</Label>
      {!hasSelection && <Hint>Choose an audience to see who this would reach.</Hint>}
      {hasSelection && loading && <Hint>Resolving recipients…</Hint>}
      {hasSelection && error && <Alert>{error}</Alert>}
      {hasSelection && !loading && !error && recipients && (
        <>
          <p className="ec-recipients-count">
            {recipients.length} recipient{recipients.length === 1 ? "" : "s"}
          </p>
          {recipients.length > 0 && (
            <ul className="ec-recipients-list">
              {recipients
                .slice()
                .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email))
                .map((r) => (
                  <li key={r.email}>
                    {r.name ? <span className="ec-recipient-name">{r.name}</span> : null}
                    <span className="ec-recipient-email">{r.email}</span>
                  </li>
                ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
