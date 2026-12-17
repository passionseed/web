/**
 * @jest-environment node
 */
import { EVIDENCE_ZONES, FRAME_TAG, type EvidenceZone } from "../../../../lib/elemental/board/contract";
import { zoneBit } from "../../../../lib/elemental/board/evidence";
import { ElementalDbError } from "../api";
import { normalizeSettings, type ElementalRuntime, type ElementalSettings } from "../context";
import { parseElementalEnv } from "../env";
import {
  INPUTS_FN,
  PAGE_SIZE,
  SET_FN,
  boxesForRow,
  refreshEvidence,
  refreshEvidenceForCard,
  runEvidenceSync,
  startEvidenceSync,
  summaryLine,
  syncEdition,
  type EvidenceInputRow,
} from "../evidenceSync";

// Made-up ids only.
const REAL = "100000000000000001";
const DRY = "100000000000000002";
const OTHER = "100000000000000003";
const team = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SETTINGS: Record<string, ElementalSettings> = {
  [REAL]: normalizeSettings({ guild_id: REAL, edition: "elemental-2026", edition_kind: "event" }, REAL)!,
  [DRY]: normalizeSettings({ guild_id: DRY, edition: "elemental-dryrun", edition_kind: "rehearsal" }, DRY)!,
  // A second guild on the same edition: the edition is read once.
  [OTHER]: normalizeSettings({ guild_id: OTHER, edition: "elemental-2026", edition_kind: "event" }, OTHER)!,
};

/** A trimmed board (as SQL returns it) with one written sticky per zone given. */
function board(zones: EvidenceZone[]): unknown[] {
  const els: unknown[] = [
    { id: "f", type: "frame", x: 0, y: 0, width: 2800, height: 400, customData: { [FRAME_TAG.team]: "t", [FRAME_TAG.label]: "fire-01" } },
    ...EVIDENCE_ZONES.map((zone, i) => ({ id: `z-${zone}`, type: "rectangle", x: i * 400, y: 0, width: 380, height: 380, frameId: "f", customData: { zone } })),
  ];
  zones.forEach((zone, k) => {
    const i = EVIDENCE_ZONES.indexOf(zone);
    els.push(
      { id: `n${k}`, type: "rectangle", x: i * 400 + 100, y: 100, width: 100, height: 80, frameId: "f", customData: {} },
      { id: `n${k}-t`, type: "text", x: i * 400 + 105, y: 105, width: 90, height: 60, frameId: "f", containerId: `n${k}`, originalText: "written" },
    );
  });
  return els;
}

const mask = (zones: EvidenceZone[]) => zones.reduce((m, z) => m | zoneBit(z), 0);

function row(n: number, over: Partial<EvidenceInputRow> = {}): EvidenceInputRow {
  return { team_id: team(n), slot: n, boxes: 0, has_tester: false, elements: [], ...over };
}

function runtime(opts: { rows?: Record<string, EvidenceInputRow[]>; failRows?: boolean; failSet?: boolean; evidenceSync?: false } = {}) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const rt = {
    env: { guildIds: [REAL, DRY, OTHER], ...(opts.evidenceSync === false ? { evidenceSync: false } : {}) },
    settings: { get: async (id: string) => SETTINGS[id] ?? null },
    api: {
      rows: async (fn: string, ...args: unknown[]) => {
        calls.push({ fn, args });
        if (opts.failRows) throw new ElementalDbError(fn, "57014");
        const [edition, after, limit] = args as [string, number, number];
        return (opts.rows?.[edition] ?? []).filter((r) => r.slot > after).slice(0, limit);
      },
      call: async (fn: string, ...args: unknown[]) => {
        calls.push({ fn, args });
        if (opts.failSet) throw new ElementalDbError(fn, "40001");
        return { updated: (JSON.parse(String(args[1])) as unknown[]).length, unchanged: 0, skipped: 0 };
      },
    },
  } as unknown as ElementalRuntime;
  return { rt, calls };
}

let log: jest.SpyInstance;
let err: jest.SpyInstance;
beforeEach(() => {
  log = jest.spyOn(console, "log").mockImplementation(() => undefined);
  err = jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  log.mockRestore();
  err.mockRestore();
});

describe("boxesForRow", () => {
  it("works out the bitmask with the shared rule", () => {
    expect(boxesForRow({ elements: board(["map", "idea"]), has_tester: false })).toBe(mask(["map", "idea"]));
    expect(boxesForRow({ elements: [], has_tester: true })).toBe(mask(["test"]));
    expect(boxesForRow({ elements: board([...EVIDENCE_ZONES]), has_tester: true })).toBe(127);
  });

  it("reads a missing or odd board as empty", () => {
    expect(boxesForRow({ elements: null, has_tester: false })).toBe(0);
    expect(boxesForRow({ elements: "x", has_tester: false })).toBe(0);
  });
});

describe("syncEdition", () => {
  it("writes only the teams whose bitmask changed, in one call", async () => {
    const { rt, calls } = runtime({
      rows: {
        "elemental-2026": [
          row(1, { elements: board(["map", "target"]) }), // 0 -> 3
          row(2, { boxes: mask(["test"]), has_tester: true }), // unchanged
          row(3, { boxes: 127, elements: board([...EVIDENCE_ZONES]) }), // unchanged, full
          row(4, { boxes: mask(["idea"]) }), // the note was deleted: back to 0
        ],
      },
    });
    const r = await syncEdition(rt.api, "elemental-2026");
    expect(r).toEqual({ edition: "elemental-2026", teams: 4, changed: 2, updated: 2, full: 1, unreadable: 0 });
    const sets = calls.filter((c) => c.fn === SET_FN);
    expect(sets).toHaveLength(1);
    expect(sets[0].args[0]).toBe("elemental-2026");
    expect(JSON.parse(String(sets[0].args[1]))).toEqual([
      { team_id: team(1), boxes: 3 },
      { team_id: team(4), boxes: 0 },
    ]);
  });

  it("pages through the teams by slot", async () => {
    const many = Array.from({ length: PAGE_SIZE * 2 + 5 }, (_, i) => row(i + 1, { has_tester: true }));
    const { rt, calls } = runtime({ rows: { "elemental-2026": many } });
    const r = await syncEdition(rt.api, "elemental-2026");
    const reads = calls.filter((c) => c.fn === INPUTS_FN).map((c) => c.args);
    expect(reads).toEqual([
      ["elemental-2026", 0, PAGE_SIZE],
      ["elemental-2026", PAGE_SIZE, PAGE_SIZE],
      ["elemental-2026", PAGE_SIZE * 2, PAGE_SIZE],
    ]);
    expect(r.teams).toBe(many.length);
    expect(r.changed).toBe(many.length);
  });

  it("writes nothing when nothing changed", async () => {
    const { rt, calls } = runtime({ rows: { "elemental-2026": [row(1), row(2)] } });
    expect((await syncEdition(rt.api, "elemental-2026")).changed).toBe(0);
    expect(calls.some((c) => c.fn === SET_FN)).toBe(false);
  });
});

describe("runEvidenceSync", () => {
  it("runs each edition once and logs counts only", async () => {
    const { rt, calls } = runtime({
      rows: { "elemental-2026": [row(1, { elements: board(["pitch"]) })], "elemental-dryrun": [row(9)] },
    });
    const out = await runEvidenceSync(rt);
    expect(out.map((r) => r.edition)).toEqual(["elemental-2026", "elemental-dryrun"]);
    expect(calls.filter((c) => c.fn === INPUTS_FN).map((c) => c.args[0])).toEqual(["elemental-2026", "elemental-dryrun"]);
    const lines = log.mock.calls.map((c) => String(c[0]));
    expect(lines).toEqual([
      "[elemental] evidence sync elemental-2026: 1 teams, 1 changed, 1 written, 0 with all 7 columns",
      "[elemental] evidence sync elemental-dryrun: 1 teams, 0 changed, 0 written, 0 with all 7 columns",
    ]);
    expect(lines.join("\n")).not.toMatch(/0000-4000|written"/);
  });

  it("never throws: a database failure is logged as a code and the run goes on", async () => {
    const { rt } = runtime({ failRows: true });
    await expect(runEvidenceSync(rt)).resolves.toEqual([]);
    expect(err.mock.calls.map((c) => String(c[0]))).toEqual([
      "[elemental] evidence sync skipped an edition this run (SQLSTATE 57014)",
      "[elemental] evidence sync skipped an edition this run (SQLSTATE 57014)",
    ]);
  });

  it("a failed write is logged, never thrown", async () => {
    const { rt } = runtime({ failSet: true, rows: { "elemental-2026": [row(1, { has_tester: true })] } });
    await expect(runEvidenceSync(rt)).resolves.toHaveLength(1);
    expect(err).toHaveBeenCalledWith("[elemental] evidence sync skipped an edition this run (SQLSTATE 40001)");
  });
});

describe("refresh and timer", () => {
  it("joins a run already in flight instead of reading the boards twice", async () => {
    const { rt, calls } = runtime({ rows: { "elemental-2026": [row(1)] } });
    const a = refreshEvidence(rt);
    const b = refreshEvidence(rt);
    expect(a).toBe(b);
    await a;
    expect(calls.filter((c) => c.fn === INPUTS_FN)).toHaveLength(2);
  });

  it("the card's refresh waits at most its timeout and never throws", async () => {
    const { rt } = runtime({ failRows: true });
    await expect(refreshEvidenceForCard(rt, 1_000)).resolves.toBeUndefined();
    const slow = runtime();
    (slow.rt.settings as unknown as { get: () => Promise<never> }).get = () => new Promise<never>(() => undefined);
    const started = Date.now();
    await refreshEvidenceForCard(slow.rt, 20);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(err).toHaveBeenCalledWith("[elemental] evidence sync: no fresh read before the card, drawing the stored stages");
  });

  it("is off with ELEMENTAL_EVIDENCE_SYNC=off: no timer, no card refresh", async () => {
    const { rt, calls } = runtime({ evidenceSync: false });
    const stop = startEvidenceSync(rt, { firstRunMs: 0, intervalMs: 5 });
    await refreshEvidenceForCard(rt);
    await new Promise((r) => setTimeout(r, 20));
    stop();
    expect(calls).toEqual([]);
    expect(log).toHaveBeenCalledWith("[elemental] evidence sync off (ELEMENTAL_EVIDENCE_SYNC=off)");
  });

  it("runs soon after start and on the interval, until stopped", async () => {
    const { rt, calls } = runtime({ rows: { "elemental-2026": [row(1)] } });
    const stop = startEvidenceSync(rt, { firstRunMs: 0, intervalMs: 10 });
    await new Promise((r) => setTimeout(r, 60));
    stop();
    const runs = calls.filter((c) => c.fn === INPUTS_FN).length;
    expect(runs).toBeGreaterThanOrEqual(2);
    await new Promise((r) => setTimeout(r, 30));
    expect(calls.filter((c) => c.fn === INPUTS_FN).length).toBe(runs);
  });

  it("reads the switch from the environment", () => {
    const base = { ELEMENTAL_GUILD_IDS: REAL, ELEMENTAL_DATABASE_URL: "postgres://elemental_bot:x@db.example.invalid:5432/postgres" };
    expect(parseElementalEnv({ ...base, ELEMENTAL_EVIDENCE_SYNC: "off" }).evidenceSync).toBe(false);
    expect(parseElementalEnv(base).evidenceSync).toBeUndefined();
  });

  it("summarises unreadable boards when there are any", () => {
    expect(summaryLine({ edition: "e", teams: 2, changed: 0, updated: 0, full: 0, unreadable: 1 })).toBe(
      "[elemental] evidence sync e: 2 teams, 0 changed, 0 written, 0 with all 7 columns, 1 boards unreadable (kept)",
    );
  });
});
