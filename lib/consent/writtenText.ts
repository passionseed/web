/** Whether any of these answers holds something the person typed or attached, rather than picked. */
export function hasWrittenText(answers: readonly unknown[]): boolean {
  return answers.some((answer) => typeof answer === "string" && answer.trim().length > 0);
}
