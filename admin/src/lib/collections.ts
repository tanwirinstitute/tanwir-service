export function groupBy<T, K>(items: Iterable<T>, keyOf: (item: T) => K | null | undefined): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === null || key === undefined) continue;
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function uniqueSorted<T extends string | number>(
  values: Iterable<T | null | undefined>,
  compare?: (a: T, b: T) => number
): T[] {
  const set = new Set<T>();
  for (const value of values) if (value !== null && value !== undefined && value !== "") set.add(value);
  return Array.from(set).sort(compare);
}

export function matchesQuery(query: string, ...fields: Array<string | number | null | undefined>): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = fields.filter((field) => field !== null && field !== undefined && field !== "").join(" ");
  return haystack.toLowerCase().includes(needle);
}
