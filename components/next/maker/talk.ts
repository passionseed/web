/** logTalk keeps this many heard lines. */
const HEARD_KEPT = 4;

/**
 * What the owner says back to one question: question 1 gets line 1, and so on.
 * The last question may get two, when there's still room to write both down.
 */
export function answersTo(ask: string[], heard: string[], question: string): string[] {
  const at = ask.indexOf(question);
  if (at < 0) return [];
  const two = at === ask.length - 1 && ask.length < HEARD_KEPT;
  return heard.slice(at, at + (two ? 2 : 1));
}
