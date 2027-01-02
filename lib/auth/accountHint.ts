/**
 * Just enough of an email to recognise your own account on a shared phone:
 * the first letters, never the rest, and never the domain.
 */
export function accountHint(email: string | null | undefined): string | null {
  const name = email?.split("@")[0]?.trim();
  if (!name) return null;
  const letters = Array.from(name);
  return `${letters.slice(0, letters.length > 3 ? 2 : 1).join("")}•••`;
}
