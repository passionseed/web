/**
 * Folds are native <details>. A #link to a closed one (or to something inside
 * it) would land on a shut box, so these open it, and every fold around it,
 * first. Client-only: they touch the DOM.
 */

/** The fold an id points at: the <details> itself, or the one it sits in. */
export function foldFor(target: Element | null): HTMLDetailsElement | null {
  if (!target) return null;
  if (target instanceof HTMLDetailsElement) return target;
  return target.closest("details");
}

/** Open the fold for this id, and any fold around it. False when the id isn't in a fold. */
export function openFoldById(id: string, doc: Document = document): boolean {
  if (!id) return false;
  const target = doc.getElementById(id);
  let fold = foldFor(target);
  if (!fold) return false;
  while (fold) {
    fold.open = true;
    fold = fold.parentElement?.closest("details") ?? null;
  }
  return true;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Scroll an element to the top, smoothly unless the reader asked for less motion. */
export function scrollToFold(id: string, doc: Document = document) {
  doc.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
}

/** The id in a location hash ("#upload" → "upload"), or "" when there isn't one. */
export function hashId(hash: string): string {
  if (!hash.startsWith("#")) return "";
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}
