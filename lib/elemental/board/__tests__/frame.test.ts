import { isValidIndex } from "../../canvas/fracIndex";
import { isPlacementObstacle, ZONE_HEADER, zoneFreeSlot } from "../../canvas/geometry";
import { EVIDENCE_ZONES, FRAME_TAG, isUnwritten, plotLabel } from "../contract";
import { BOARD_COPY } from "../copy";
import { boardZones, buildTeamFrame, coversAllZones, FRAME_SIZE, LINE_LAYOUT, lineWidth, teamFrameId, visibleLength } from "../frame";

const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const OWNER = "00000000-0000-4000-8000-0000000000a0";

type El = Record<string, unknown> & { id: string; type: string; x: number; y: number; width: number; height: number; customData?: Record<string, unknown> };

describe("Elemental team frame", () => {
  const els = buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, editors: ["u2", OWNER, "u1", "u2"], now: 1 }) as unknown as El[];
  const frame = els.find((e) => e.type === "frame")!;
  const zones = els.filter((e) => typeof e.customData?.zone === "string");
  const starters = els.filter((e) => e.type === "rectangle" && e.customData?.elementalStarter);
  const inside = (b: El, box: El) => b.x >= box.x && b.y >= box.y && b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height;

  it("draws the six columns left to right, once each, inside the frame", () => {
    expect(coversAllZones()).toBe(true);
    expect(zones.map((z) => z.customData!.zone)).toEqual([...EVIDENCE_ZONES]);
    for (let i = 1; i < zones.length; i++) expect(zones[i].x).toBeGreaterThanOrEqual(zones[i - 1].x + zones[i - 1].width);
    for (const z of zones) {
      expect(inside(z, frame)).toBe(true);
      expect(z.frameId).toBe(teamFrameId(TEAM));
      expect(z.locked).toBe(true);
      expect(z.customData).toMatchObject({ title: BOARD_COPY.columns[z.customData!.zone as "target"].title, minHeight: z.height });
    }
  });

  it("gives every column the note + เพิ่ม adds there", () => {
    for (const z of zones) {
      const key = z.customData!.zone as (typeof EVIDENCE_ZONES)[number];
      expect(z.customData!.note).toEqual({ text: BOARD_COPY.columns[key].note, color: expect.stringMatching(/^#[0-9a-f]{6}$/) });
    }
  });

  it("starts each column with its starter notes, inside the column, none overlapping", () => {
    const count = (zone: string) => starters.filter((s) => s.id.startsWith(`${teamFrameId(TEAM)}-zone-${zone}-`)).length;
    expect(Object.fromEntries(EVIDENCE_ZONES.map((z) => [z, count(z)]))).toEqual({ map: 6, target: 1, interview: 3, problem: 1, idea: 1, test: 3, pitch: 3 });
    for (const s of starters) {
      const zone = zones.find((z) => s.id.startsWith(`${z.id}-`))!;
      expect(inside(s, zone)).toBe(true);
      expect(s.y).toBeGreaterThanOrEqual(zone.y + ZONE_HEADER);
      expect(s.locked).toBe(false);
      for (const o of starters) {
        if (o === s) continue;
        const apart = s.x + s.width <= o.x || o.x + o.width <= s.x || s.y + s.height <= o.y || o.y + o.height <= s.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("keeps the prototype and before → after above the test notes, so /tester notes land after them", () => {
    const test = zones.find((z) => z.customData!.zone === "test")!;
    const kinds = starters.filter((s) => s.id.startsWith(`${test.id}-`)).map((s) => s.customData!.elementalStarter);
    expect(kinds).toEqual(["prototype", "change", "test"]);
    const obstacles = els.filter(isPlacementObstacle);
    const slot = zoneFreeSlot(test, obstacles)!;
    const tops = starters.filter((s) => s.id.startsWith(`${test.id}-`)).map((s) => s.y);
    expect(slot.y).toBeGreaterThan(Math.max(...tops));
  });

  it("binds each starter's text to it, starting as its template (unwritten)", () => {
    for (const s of starters) {
      const label = els.find((e) => e.containerId === s.id)!;
      expect((s.boundElements as { id: string; type: string }[])[0]).toEqual({ id: label.id, type: "text" });
      expect(label.originalText).toBe(s.customData!.template);
      expect(isUnwritten(String(label.originalText), s.customData!.template)).toBe(true);
      expect(isUnwritten(`${label.originalText} แม่ค้าในตลาด`, s.customData!.template)).toBe(false);
    }
  });

  it("leaves room for three features above the features line, and parked ideas below it", () => {
    const idea = zones.find((z) => z.customData!.zone === "idea")!;
    const divider = els.find((e) => e.id === `${idea.id}-divider`)!;
    const parked = els.find((e) => e.id === `${idea.id}-parked`)!;
    expect(parked.text).toBe(BOARD_COPY.parked);
    // The starter takes the first slot; "+ เพิ่ม" fills three more above the line, then goes below it.
    const taken: El[] = els.filter(isPlacementObstacle);
    const add = () => {
      const slot = zoneFreeSlot(idea, taken)!;
      taken.push({ x: slot.x - 120, y: slot.y - 100, width: 240, height: 200 } as El);
      return slot;
    };
    for (let i = 0; i < 3; i++) expect(add().y + 100).toBeLessThanOrEqual(divider.y);
    expect(add().y - 100).toBeGreaterThan(divider.y);
    expect(parked.y).toBeGreaterThan(divider.y);
  });

  it("tags the frame as the team's project canvas, owned by the board owner", () => {
    expect(frame.id).toBe(`elemental-${TEAM}`);
    expect(frame.id).toMatch(/^[A-Za-z0-9_-]{1,100}$/);
    expect(frame.name).toBe("water-03");
    expect(frame.customData).toMatchObject({
      project: frame.id,
      owner: OWNER,
      editors: ["u1", "u2"],
      [FRAME_TAG.team]: TEAM,
      [FRAME_TAG.label]: "water-03",
      autoVersions: true,
    });
    expect(frame.frameId).toBeNull();
    expect(frame.width).toBe(FRAME_SIZE.width);
  });

  it("indexes every element validly, in order, with the frame last", () => {
    const idx = els.map((e) => e.index as string);
    expect(idx.every(isValidIndex)).toBe(true);
    expect([...idx].sort()).toEqual(idx);
    expect(els[els.length - 1]).toBe(frame);
    expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
  });

  it("is the same every time it is built", () => {
    expect(buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, editors: ["u1", "u2"], now: 1 })).toEqual(els);
  });

  it("carries the plot label only, never a project, a person or an evidence code", () => {
    const header = els.find((e) => e.customData?.[FRAME_TAG.header]);
    expect(header?.text).toBe("water-03");
    expect(() => buildTeamFrame({ teamId: TEAM, label: "Team Rocket", ownerId: OWNER })).toThrow(/plot label/);
    expect(plotLabel("fire", 7)).toBe("fire-07");
    for (const e of els) if (typeof e.text === "string") expect(e.text).not.toMatch(/E\d\.\d/);
  });

  it("has no em dashes in its copy", () => {
    const all = [
      BOARD_COPY.flow,
      BOARD_COPY.prototype,
      BOARD_COPY.change,
      BOARD_COPY.parked,
      ...Object.values(BOARD_COPY.use),
      ...Object.values(BOARD_COPY.columns).flatMap((c) => [c.title, c.line, c.note]),
    ];
    for (const line of all) expect(line).not.toMatch(/—/);
  });
});

describe("column labels", () => {
  it("wrap so the grey line fits its column and stays above where notes start", () => {
    const els = buildTeamFrame({ teamId: TEAM, label: "fire-01", ownerId: "o", now: 1 }) as unknown as El[];
    for (const z of boardZones()) {
      const label = els.find((e) => e.id.endsWith(`-zone-${z.zone}-label`))!;
      const lines = String(label.text).split("\n");
      const max = Math.max(...lines.map(visibleLength));
      expect(max * LINE_LAYOUT.fontSize * LINE_LAYOUT.charWidth).toBeLessThanOrEqual(lineWidth(z));
      expect(LINE_LAYOUT.top + lines.length * LINE_LAYOUT.fontSize * 1.35).toBeLessThanOrEqual(ZONE_HEADER);
    }
  });

  it("counts Thai vowel and tone marks as no width", () => {
    expect(visibleLength("ที่")).toBe(1);
    expect(visibleLength("คนที่คุย")).toBe(5);
  });
});

describe("the problem map", () => {
  const els = buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, now: 1 }) as unknown as El[];
  const map = els.find((e) => e.customData?.zone === "map")!;
  const starters = els.filter((e) => e.type === "rectangle" && e.id.startsWith(`${map.id}-starter-`));
  const arrows = els.filter((e) => e.type === "arrow");

  it("comes first, left of the six columns, and keeps its notes' own colours", () => {
    const zones = els.filter((e) => typeof e.customData?.zone === "string");
    expect(zones[0]).toBe(map);
    expect(map.customData!.adopt).toBe(false);
    expect(starters.map((s) => s.customData!.elementalStarter)).toEqual(["core", "cause", "cause", "effect", "effect", "others"]);
  });

  it("joins causes to the problem and the problem to its effects with bound arrows", () => {
    const [core, c1, c2, e1, e2] = starters;
    const pairs = arrows.map((a) => [(a.startBinding as { elementId: string }).elementId, (a.endBinding as { elementId: string }).elementId]);
    expect(pairs).toEqual([
      [c1.id, core.id],
      [c2.id, core.id],
      [core.id, e1.id],
      [core.id, e2.id],
    ]);
    for (const a of arrows) {
      const [from, to] = [els.find((e) => e.id === (a.startBinding as { elementId: string }).elementId)!, els.find((e) => e.id === (a.endBinding as { elementId: string }).elementId)!];
      expect(from.boundElements).toContainEqual({ id: a.id, type: "arrow" });
      expect(to.boundElements).toContainEqual({ id: a.id, type: "arrow" });
      expect(a.x).toBeGreaterThan(from.x + from.width);
      expect(a.x + (a.points as number[][])[1][0]).toBeLessThan(to.x);
      expect(a.frameId).toBe(teamFrameId(TEAM));
    }
    // Arrows come after the notes they join, as Excalidraw indexes them.
    const index = (id: string) => els.findIndex((e) => e.id === id);
    for (const a of arrows) for (const s of starters) expect(index(a.id)).toBeGreaterThan(index(s.id));
  });
});
