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

  it("backfills v1 notes as team notes (they were already shown to teams) and defaults new ones to memo", () => {
    expect(sql).toMatch(/add column if not exists kind text not null default 'team'/);
    expect(sql).toMatch(/alter column kind set default 'memo'/);
    expect(sql).toMatch(/check \(kind in \('memo', 'team'\)\)/);
  });

  it("the bot's due and mark functions read kind = 'team' only", () => {
    const fn = (name: string) => sql.slice(sql.indexOf(`function public.${name}(`), sql.indexOf("$$;", sql.indexOf(`function public.${name}(`)));
    expect(fn("elemental_bot_team_notes_due")).toMatch(/where n\.kind = 'team'/);
    expect(fn("elemental_bot_team_notes_mark")).toMatch(/and n\.kind = 'team'/);
  });

  it("keeps the new table closed to anon, authenticated and the bot", () => {
    expect(sql).toMatch(/alter table public\.elemental_team_note_reads enable row level security/);
    expect(sql).toMatch(/revoke all on table public\.elemental_team_note_reads from public, anon, authenticated, elemental_bot/);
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

describe("only reviewed code reads notes", () => {
  // Each of these filters memos out before anything reaches a student, or never serves students.
  const ALLOWED = new Set([
    "lib/supabase/elemental-team-notes.ts",
    // The bot's own copy of the table name is only in SQL; listed in case it moves.
  ]);

  it("elemental_team_notes is named only in the notes data layer", () => {
    const files = [...walk("app"), ...walk("components"), ...walk("lib"), ...walk("bot/src")];
    const hits = files.filter((f) => /["'`]elemental_team_notes["'`]/.test(read(f)));
    expect(hits.filter((f) => !ALLOWED.has(f))).toEqual([]);
    expect(hits).toContain("lib/supabase/elemental-team-notes.ts");
  });

  it("the unread API and the whiteboard dot never carry a note body", () => {
    const route = read("app/api/hackathon/elemental/team-notes/unread/route.ts");
    const dot = read("components/hackathon/elemental/team-notes/TeamNotesUnreadDot.tsx");
    for (const src of [route, dot]) expect(src).not.toMatch(/\.body\b|author_name|authorName/);
  });
});
