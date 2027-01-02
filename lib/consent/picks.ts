/** An id, a code, a slug or a date: one plain word. Anything else counts as typed. */
const PICK = /^[\w.:+-]{1,128}$/;

export function isPick(value: unknown): boolean {
  return typeof value !== "string" || PICK.test(value);
}

/**
 * The same data without anything a person could have typed, in values and in
 * keys. For routes that save clicks and progress: they never ask for a birth
 * date, so they must not be able to store someone's words either.
 */
export function picksOnly<T>(value: T): T {
  if (Array.isArray(value)) return value.filter(isPick).map(picksOnly) as T;
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, item]) => isPick(key) && isPick(item))
      .map(([key, item]) => [key, picksOnly(item)])
  ) as T;
}
