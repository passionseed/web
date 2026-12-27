/**
 * Resolves once the first screen's pictures are in (or have failed): the ones
 * LaunchStage marks high priority. Everything else the page wants, from the
 * exhaust to the 3D launch, waits for this, so a phone spends its first
 * seconds on what is on screen.
 */
export function stillsReady(root: ParentNode): Promise<void> {
  const stills = [...root.querySelectorAll<HTMLImageElement>('img[fetchpriority="high"]')];
  return Promise.allSettled(stills.map((img) => img.decode())).then(() => undefined);
}
