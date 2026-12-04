import { BOARD_COPY } from "../../../../lib/elemental/board/copy";
import { TESTER } from "./tester";

/**
 * The interview button (📝 บันทึกการคุย) on the team board's pin, its form and
 * the sticky it writes into the board's คุยกับคนจริง column.
 *
 * The form's labels and the sticky's lines are the board's own interview
 * starter (lib/elemental/board/copy.ts), read line by line, so a note from the
 * button and a "+ เพิ่ม" note on the board read alike. The refusals and the
 * canvas lines are /tester's. New Thai here is only the button, the form title
 * and the success head ([TH-REVIEW]).
 */

export type InterviewField = "who" | "last" | "fix" | "cost" | "quote";
export const INTERVIEW_FIELDS: readonly InterviewField[] = ["who", "last", "fix", "cost", "quote"];

/** "คนที่คุย (…): …" → "คนที่คุย (…)": a starter line without its blank. */
const lineLabel = (line: string) => line.replace(/:\s*"?…"?\s*$/, "").trim();
const STARTER_LINES = BOARD_COPY.columns.interview.note.split("\n").map(lineLabel);
if (STARTER_LINES.length !== INTERVIEW_FIELDS.length) {
  throw new Error("interview starter: expected one line per field");
}

/** The starter's line label for each field, in the starter's order. */
export const STARTER_LABELS = Object.fromEntries(INTERVIEW_FIELDS.map((f, n) => [f, STARTER_LINES[n]])) as Record<InterviewField, string>;

/** The label without its bracketed hint: the short name a refusal uses. */
const shortName = (label: string) => label.replace(/\s*\(.*\)\s*$/, "").trim();
/** /tester's "(ไม่ใส่ก็ได้)", taken from its quote label. */
const OPTIONAL = /\([^)]*\)\s*$/.exec(TESTER.labels.quote)?.[0] ?? "";

export const INTERVIEW = {
  // [TH-REVIEW] Big's words for the button (max 80 characters).
  button: "บันทึกการคุย",
  buttonEmoji: "📝",
  // [TH-REVIEW] the form's title (max 45 characters).
  modalTitle: "บันทึกการคุย",
  /** The line above the fields: the board column's own grey line. */
  modalNote: BOARD_COPY.columns.interview.line,
  /** Field labels (max 45 characters): the starter's lines; the quote says it may stay empty. */
  labels: {
    ...STARTER_LABELS,
    quote: OPTIONAL ? `${STARTER_LABELS.quote} ${OPTIONAL}` : STARTER_LABELS.quote,
  } as Record<InterviewField, string>,
  /** Only "who" has one: /tester's example of general words. */
  placeholders: { who: TESTER.placeholders.who } as Partial<Record<InterviewField, string>>,
  /** Short names used in refusals. */
  fieldNames: Object.fromEntries(INTERVIEW_FIELDS.map((f) => [f, shortName(STARTER_LABELS[f])])) as Record<InterviewField, string>,

  // [TH-REVIEW] the private answer after the form: saved, then the board link.
  saved: "📝 บันทึกการคุยแล้ว",
  repeated: TESTER.repeated,
  boardLink: (url: string) => `<${url}>`,
} as const;

export type InterviewValues = Record<InterviewField, string>;

/**
 * The sticky's text: the starter's lines with what the team typed, "…" for a
 * blank (the team finishes it on the board). Plain lines, no markdown.
 */
export function interviewNoteText(fields: Partial<Record<InterviewField, string | null>>): string {
  return INTERVIEW_FIELDS.map((f) => {
    const value = fields[f]?.trim() || "…";
    return f === "quote" ? `${STARTER_LABELS[f]}: "${value}"` : `${STARTER_LABELS[f]}: ${value}`;
  }).join("\n");
}
