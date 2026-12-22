export type NonNullishValue = {};

export type Thrown = NonNullishValue | null | undefined;

export function errorMessage(error: Thrown): string {
  return error instanceof Error ? error.message : String(error);
}
