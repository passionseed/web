/**
 * Invariants of an Elemental team board under random student actions: Unlock
 * all, delete, move the frame, move and write notes, copy and paste, group,
 * undo, paste from another team's board, and two people saving at once, with
 * and without the browser's own repair (an old or tampered browser). After
 * every save, what is stored must have its layout intact, one of each
 * starter, and counts that match the notes written.
 */
import { buildTeamFrame, teamFrameId } from "../frame";
import { type BoardEl, canonicalFor, boardFixes, hasLayoutKey, sectionAt } from "../layout";
import { readTeamBoard } from "../read";
import { guardSave } from "../save-guard";
import { EVIDENCE_ZONES, type EvidenceZone } from "../contract";

const OWNER = "00000000-0000-4000-8000-0000000000a0";
const TEAM_A = "0f8b7c1e-1111-4222-8333-444455556666";
const TEAM_B = "1a2b3c4d-1111-4222-8333-444455556666";
const FRAME = teamFrameId(TEAM_A);
const SIDE = new Set(["prototype", "change"]);

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Scene = Map<string, BoardEl>;
const build = (team: string) =>
  (buildTeamFrame({ teamId: team, label: "water-03", ownerId: OWNER, now: 1 }) as unknown as BoardEl[]).map((el) => ({ ...el, version: 1 }));
const clone = (s: Scene): Scene => new Map([...s].map(([k, v]) => [k, structuredClone(v)]));
const bump = (el: BoardEl, change: Partial<BoardEl>): BoardEl => ({ ...el, ...change, version: (el.version ?? 0) + 1 });
const live = (s: Scene) => [...s.values()].filter((el) => !el.isDeleted);
const textOf = (s: Scene, id: string) => live(s).find((el) => el.containerId === id);
const isNoteRect = (s: Scene, el: BoardEl) =>
  el.type === "rectangle" && !el.isDeleted && !hasLayoutKey(el) && el.frameId === FRAME && Boolean(textOf(s, el.id));

/** What a person wrote, per section, by an oracle that knows nothing of tags: the builder's column under the note now. */
function expected(stored: Scene): Record<EvidenceZone, number> {
  const out = Object.fromEntries(EVIDENCE_ZONES.map((z) => [z, 0])) as Record<EvidenceZone, number>;
  const canon = canonicalFor(stored.get(FRAME)!, [...stored.values()])!;
  for (const el of live(stored)) {
    if (!isNoteRect(stored, el) || SIDE.has(String(el.customData?.elementalStarter ?? ""))) continue;
    if (!String(textOf(stored, el.id)!.originalText ?? "").startsWith("written")) continue;
    const zone = sectionAt(canon, el);
    if (zone) out[zone] += 1;
  }
  return out;
}

const sum = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);

/**
 * `exact`: one person, so where a note sits is where they put it, and each section must match.
 * Two people can move the frame and a note at once and one move loses (as in Excalidraw); then
 * the note keeps the section it was saved in, and every written note must still count exactly once.
 */
function checkInvariants(stored: Scene, exact: boolean) {
  const frame = stored.get(FRAME)!;
  const canon = canonicalFor(frame)!;
  for (const [id, piece] of canon.layout) {
    const el = stored.get(id);
    expect(el && !el.isDeleted).toBe(true);
    if (id === FRAME) continue;
    expect(el).toMatchObject({ locked: true, groupIds: [] });
    expect(Math.abs(el!.x - piece.x) < 0.5 && Math.abs(el!.y - piece.y) < 0.5).toBe(true);
  }
  const starters = live(stored).filter((el) => el.customData?.elementalStarter);
  expect(starters.every((el) => canon.starters.has(el.id))).toBe(true);
  for (const el of starters) expect(el.customData).toMatchObject(canon.starters.get(el.id)!);
  const strays = live(stored).filter((el) => hasLayoutKey(el) && !canon.layout.has(el.id) && el.frameId === FRAME);
  expect(strays).toEqual([]);
  const columns = readTeamBoard([...stored.values()], FRAME).columns;
  if (exact) expect(columns).toEqual(expected(stored));
  else expect(sum(columns)).toBe(sum(expected(stored)));
}

function runScenario(seed: number, people: number, repairInBrowser: boolean) {
  const r = rng(seed);
  const pick = <T,>(xs: T[]): T => xs[Math.floor(r() * xs.length)];
  const stored: Scene = new Map(build(TEAM_A).map((el) => [el.id, el]));
  const other = build(TEAM_B);
  const browsers = Array.from({ length: people }, () => clone(stored));
  const history = new Map<string, BoardEl[]>();
  let n = 0;
  const put = (s: Scene, el: BoardEl) => {
    const before = s.get(el.id);
    if (before) history.set(el.id, [...(history.get(el.id) ?? []), before]);
    s.set(el.id, el);
  };

  const actions: ((s: Scene) => void)[] = [
    (s) => live(s).forEach((el) => put(s, bump(el, { locked: false }))), // Unlock all
    (s) => {
      const el = pick(live(s).filter((e) => e.type !== "frame" && !e.containerId));
      if (!el) return;
      put(s, bump(el, { isDeleted: true }));
      const t = textOf(s, el.id);
      if (t) put(s, bump(t, { isDeleted: true }));
    },
    (s) => {
      const dx = Math.round(r() * 800 - 400);
      const dy = Math.round(r() * 400 - 200);
      for (const el of live(s)) if (el.id === FRAME || el.frameId === FRAME) put(s, bump(el, { x: el.x + dx, y: el.y + dy }));
    },
    (s) => {
      // Resize the frame from its left or top edge: the frame moves, its children do not.
      const frame = s.get(FRAME)!;
      const d = Math.round(r() * 600 - 300);
      put(s, bump(frame, r() < 0.5 ? { x: frame.x + d, width: frame.width - d } : { y: frame.y + d, height: frame.height - d }));
    },
    (s) => {
      const note = pick(live(s).filter((el) => isNoteRect(s, el)));
      if (!note) return;
      const col = pick(canonicalFor(s.get(FRAME)!, [...s.values()])!.columns);
      const dx = col.x + 24 + r() * Math.max(1, col.width - 300) - note.x;
      const dy = col.y + 120 + r() * 400 - note.y;
      put(s, bump(note, { x: note.x + dx, y: note.y + dy }));
      const t = textOf(s, note.id)!;
      put(s, bump(t, { x: t.x + dx, y: t.y + dy }));
    },
    (s) => {
      const note = pick(live(s).filter((el) => isNoteRect(s, el)));
      if (!note) return;
      const t = textOf(s, note.id)!;
      put(s, bump(t, { text: `written ${n}`, originalText: `written ${n++}` }));
    },
    (s) => {
      const note = pick(live(s).filter((el) => isNoteRect(s, el)));
      if (!note) return;
      const id = `copy-${n++}`;
      const t = textOf(s, note.id)!;
      put(s, { ...structuredClone(note), id, x: note.x + 10, version: 1, boundElements: [{ id: `${id}-t`, type: "text" }] });
      put(s, { ...structuredClone(t), id: `${id}-t`, containerId: id, x: t.x + 10, version: 1 });
    },
    (s) => {
      const group = `g${n++}`;
      for (let i = 0; i < 3; i++) {
        const el = pick(live(s));
        put(s, bump(el, { groupIds: [group] }));
      }
    },
    (s) => {
      const id = pick([...history.keys()]);
      const old = id ? history.get(id)!.at(-1) : undefined;
      const now = id ? s.get(id) : undefined;
      if (!old || !now || old.containerId || textOf(s, id!)?.originalText?.startsWith("written")) return;
      put(s, { ...old, version: (now.version ?? 0) + 1 }); // undo: the old copy, as a new version
    },
    (s) => {
      const frame = s.get(FRAME)!;
      const zone = pick(other.filter((el) => el.type === "rectangle" && (el.customData?.zone || el.customData?.elementalStarter)));
      const id = `pasted-${n++}`;
      put(s, { ...structuredClone(zone), id, frameId: FRAME, x: frame.x + 200, y: frame.y + 300, version: 1, boundElements: [] });
    },
  ];

  const save = (s: Scene) => {
    if (repairInBrowser) for (const fix of boardFixes([...s.values()], FRAME).fixes) put(s, { ...fix, version: (s.get(fix.id)?.version ?? 0) + 1 });
    const sent = [...s.values()].filter((el) => (el.version ?? 0) > (stored.get(el.id)?.version ?? 0));
    if (!sent.length) return;
    const { elements, corrected } = guardSave(clone(stored), sent);
    // Postgres keeps an incoming copy with a higher version.
    for (const el of elements) if ((el.version ?? 0) > (stored.get(el.id)?.version ?? 0)) stored.set(el.id, structuredClone(el));
    const sentVersion = new Map(sent.map((el) => [el.id, el.version]));
    for (const c of corrected) {
      const mine = s.get(c.id);
      const v = sentVersion.get(c.id);
      if (v === undefined ? !mine || (c.version ?? 0) > (mine.version ?? 0) : mine?.version === v) s.set(c.id, structuredClone(c));
    }
    checkInvariants(stored, people === 1);
  };
  const pull = (s: Scene) => {
    for (const el of stored.values()) if ((el.version ?? 0) > (s.get(el.id)?.version ?? 0)) s.set(el.id, structuredClone(el));
  };

  for (let step = 0; step < 60; step++) {
    const s = pick(browsers);
    pick(actions)(s);
    if (r() < 0.6) save(s);
    if (r() < 0.3) pull(pick(browsers));
  }
  for (const s of browsers) {
    pull(s);
    pick(actions)(s);
    save(s);
  }
}

describe("Elemental board invariants under random student actions", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const people = seed % 2 === 0 ? 2 : 1;
    const repair = seed % 3 !== 0;
    it(`seed ${seed}: ${people} ${people === 1 ? "person" : "people"}, browser repair ${repair ? "on" : "off"}`, () => runScenario(seed, people, repair));
  }
});
