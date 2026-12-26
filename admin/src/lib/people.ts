export type PersonLike = {
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  email?: string | null;
};

export function displayName(person: PersonLike): string {
  const split = [person.firstName?.trim(), person.lastName?.trim()].filter(Boolean).join(" ");
  return split || person.name?.trim() || person.email?.trim() || "";
}

export function initials(person: PersonLike): string {
  const first = person.firstName?.trim()?.[0];
  const last = person.lastName?.trim()?.[0];
  let combined = [first, last].filter(Boolean).join("");
  if (!combined && person.name) {
    const parts = person.name.trim().split(/\s+/).filter(Boolean);
    combined = [parts[0]?.[0], parts.length > 1 ? parts[parts.length - 1][0] : undefined].filter(Boolean).join("");
  }
  return (combined || person.email?.trim()?.[0] || "?").toUpperCase();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
