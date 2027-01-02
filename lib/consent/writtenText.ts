/**
 * Whether any of these answers holds something the person typed or attached,
 * however deep it sits. Numbers and true/false are picks. Pass only the fields
 * a person writes in: a picked option can be a string too.
 */
export function hasWrittenText(answer: unknown): boolean {
  if (typeof answer === "string") return answer.trim().length > 0;
  if (answer === null || typeof answer !== "object") return false;
  return Object.values(answer).some(hasWrittenText);
}
