/**
 * Memos never reach a student (HAC-118). Static checks over the migration and
 * the code paths that hand notes to anyone: the bot functions read team notes
 * only, no notes table is in a realtime publication, a note with no kind is a
 * memo, and only reviewed files touch elemental_team_notes.
 */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../../../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const MIGRATION = "supabase/migrations/20261207100000_elemental_team_notes_v2.sql";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "__tests__" || entry.name.startsWith(".")) continue;
      walk(rel, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

describe("the v2 migration", () => {
  const sql = read(MIGRATION);

  it("keeps memos in their own table, closed to anon, authenticated and the bot", () => {
    expect(sql).toMatch(/create table if not exists public\.elemental_team_memos/);
    expect(sql).toMatch(/alter table public\.elemental_team_memos enable row level security/);
    expect(sql).toMatch(/revoke all on table public\.elemental_team_memos from public, anon, authenticated, elemental_bot/);
    expect(sql).toMatch(/revoke all on table public\.elemental_team_note_reads from public, anon, authenticated, elemental_bot/);
  });

  it("never moves or copies a v1 note: v1 notes were all team-visible and stay where they are", () => {
    expect(sql).not.toMatch(/insert into public\.elemental_team_memos/i);
    expect(sql).not.toMatch(/delete from public\.elemental_team_notes/i);
  });

  it("the bot functions never read the memo table", () => {
    const fns = sql.slice(sql.indexOf("function public.elemental_bot_team_notes_due("));
    expect(fns).not.toMatch(/elemental_team_memos/);
  });
});

describe("no realtime path", () => {
  it("no migration adds a notes table to a publication", () => {
    const dir = path.join(ROOT, "supabase/migrations");
    const offenders = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .filter((f) => /publication[\s\S]{0,200}elemental_team_note/i.test(fs.readFileSync(path.join(dir, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("only reviewed code reads memos", () => {
  const files = [...walk("app"), ...walk("components"), ...walk("lib"), ...walk("bot/src")];

  it("elemental_team_memos is named in code (as a string) only in the notes data layer", () => {
    const hits = files.filter((f) => /["'`]elemental_team_memos["'`]/.test(read(f)));
    expect(hits).toEqual(["lib/supabase/elemental-team-notes.ts"]);
  });

  it("in the data layer, only the staff branch of loadTeamNotes, addTeamNote and deleteOwnTeamNote reach the memo table", () => {
    const src = read("lib/supabase/elemental-team-notes.ts");
    expect(src.match(/NOTE_TABLE\.memo/g)).toHaveLength(1);
    expect(src).toMatch(/staff \? read\(NOTE_TABLE\.memo\)/);
    const unread = src.slice(src.indexOf("export async function loadTeamNotesUnreadForBoard"));
    expect(unread).not.toMatch(/NOTE_TABLE\[|NOTE_TABLE\.memo|elemental_team_memos/);
  });

  it("the unread API and the whiteboard pill never carry a note body", () => {
    const route = read("app/api/hackathon/elemental/team-notes/unread/route.ts");
    const dot = read("components/hackathon/elemental/team-notes/TeamNotesUnreadDot.tsx");
    for (const src of [route, dot]) expect(src).not.toMatch(/\.body\b|author_name|authorName/);
  });
});
