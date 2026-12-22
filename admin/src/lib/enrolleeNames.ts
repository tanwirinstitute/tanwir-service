const ENROLLEE_NAMES_KEYS = ["Enter Names Below"];

export function enrolleeNames(formResponses: Record<string, string> | undefined): string[] {
  if (!formResponses) return [];
  for (const key of ENROLLEE_NAMES_KEYS) {
    const raw = formResponses[key];
    if (!raw || !raw.trim()) continue;
    return raw
      .split(/\r?\n|\s+\band\b\s+/i)
      .map((name) => name.trim())
      .filter(Boolean);
  }
  return [];
}
