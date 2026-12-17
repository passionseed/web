/** True when the visitor asked for less motion: camera moves jump instead of gliding. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Opens a page that only exists once `make` resolves (a copy of the board) in
 * a new tab. The tab is opened during the click, before the wait, because
 * browsers block a popup opened later (Safari on phones always does). If the
 * browser blocks it anyway, the page opens in this tab instead. On failure
 * the empty tab is closed and the error is rethrown.
 */
export async function openInNewTab(make: () => Promise<string>): Promise<void> {
  const tab = window.open("", "_blank");
  try {
    const url = await make();
    if (tab && !tab.closed) tab.location.href = url;
    else window.location.assign(url);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
