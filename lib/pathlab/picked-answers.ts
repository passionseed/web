import type { SubmitPathAssessmentInput } from "@/types/pathlab-content";

type Question = { id: string; options?: Array<{ option: string }> | null };

/**
 * Quiz and checklist answers as they may be saved: only options and items the
 * activity really has. Text a person writes belongs in text_answer, which asks
 * for consent first, so nothing typed may come in through these two.
 */
export function pickedAnswers(
  assessment: { assessment_type: string; metadata?: unknown },
  questions: Question[],
  input: Pick<SubmitPathAssessmentInput, "quiz_answers" | "metadata">
): { quiz_answers: Record<string, string> | null; metadata: { checked?: Record<string, boolean> } } {
  if (assessment.assessment_type === "quiz") {
    const offered = (id: string, answer: unknown) =>
      questions.some((question) => question.id === id && question.options?.some(({ option }) => option === answer));
    const answers = Object.entries(input.quiz_answers ?? {}).filter(([id, answer]) => offered(id, answer));
    return { quiz_answers: answers.length ? Object.fromEntries(answers) : null, metadata: {} };
  }
  if (assessment.assessment_type === "checklist") {
    const items: unknown = (assessment.metadata as { items?: unknown } | null)?.items;
    const known = new Set(Array.isArray(items) ? items : []);
    const checked = Object.entries((input.metadata?.checked ?? {}) as Record<string, unknown>).filter(
      (entry): entry is [string, boolean] => known.has(entry[0]) && typeof entry[1] === "boolean"
    );
    return { quiz_answers: null, metadata: { checked: Object.fromEntries(checked) } };
  }
  return { quiz_answers: null, metadata: {} };
}
