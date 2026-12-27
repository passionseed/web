/**
 * The text of Elemental board notes, read from raw Excalidraw elements
 * (whiteboards.elements jsonb).
 *
 * read.ts places notes in zones but never returns what they say. This is the
 * one place that does, for the pages that show a team's notes to mentors and
 * problem owners (lib/hackathon/elemental/team-evidence.ts), which redact it.
 * It returns text only: never authors (customData.createdBy / updatedBy),
 * links or any other element field.
 *
 * Bot-safe: no imports, so the bot could read notes the same way.
 */

type RawTextElement = {
  id?: unknown;
  type?: unknown;
  isDeleted?: unknown;
  containerId?: unknown;
  text?: unknown;
  originalText?: unknown;
};

function asRecord(value: unknown): RawTextElement | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as RawTextElement) : null;
}

/** What a text element says: the unwrapped original when Excalidraw kept one, else the wrapped text. */
function textOf(el: RawTextElement): string {
  if (typeof el.originalText === "string" && el.originalText.length > 0) return el.originalText;
  return typeof el.text === "string" ? el.text : "";
}

/**
 * The text of each note id: a text note's own text, or the bound text inside
 * a shape (a sticky). Ids with no text are left out.
 */
export function noteTexts(elements: readonly unknown[] | null | undefined, noteIds: Iterable<string>): Map<string, string> {
  const wanted = new Set(noteIds);
  const out = new Map<string, string>();
  if (!Array.isArray(elements) || wanted.size === 0) return out;

  const own = new Map<string, string>();
  const bound = new Map<string, string[]>();
  for (const raw of elements) {
    const el = asRecord(raw);
    if (!el || el.isDeleted === true || el.type !== "text" || typeof el.id !== "string") continue;
    const text = textOf(el);
    if (!text) continue;
    const container = typeof el.containerId === "string" && el.containerId ? el.containerId : null;
    if (container) {
      if (!wanted.has(container)) continue;
      const list = bound.get(container);
      if (list) list.push(text);
      else bound.set(container, [text]);
    } else if (wanted.has(el.id)) {
      own.set(el.id, text);
    }
  }

  for (const id of wanted) {
    const text = own.get(id) ?? bound.get(id)?.join("\n");
    if (text) out.set(id, text);
  }
  return out;
}
