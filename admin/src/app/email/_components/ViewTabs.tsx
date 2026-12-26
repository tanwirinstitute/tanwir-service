import type { ConsoleView } from "../_lib/useEmailConsole";

export default function ViewTabs({
  view,
  onChange,
  historyDisabled,
}: {
  view: ConsoleView;
  onChange: (view: ConsoleView) => void;
  historyDisabled: boolean;
}) {
  return (
    <div className="ec-viewtabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={view === "compose"}
        className={view === "compose" ? "ec-viewtab active" : "ec-viewtab"}
        onClick={() => onChange("compose")}
      >
        Compose
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === "history"}
        className={view === "history" ? "ec-viewtab active" : "ec-viewtab"}
        onClick={() => onChange("history")}
        disabled={historyDisabled}
      >
        History
      </button>
    </div>
  );
}
