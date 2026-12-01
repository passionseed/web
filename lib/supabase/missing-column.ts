/** A column the query asked for isn't there yet (a migration not applied). */
export function isMissingColumn(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  return e?.code === "42703" || e?.code === "PGRST204" || /column .* does not exist|could not find .* column/i.test(e?.message ?? "");
}
