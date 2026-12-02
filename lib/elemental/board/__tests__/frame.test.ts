import { isValidIndex } from "../../canvas/fracIndex";
import { EVIDENCE_ZONES, FRAME_TAG, plotLabel } from "../contract";
import { BOARD_COPY } from "../copy";
import { boardZones, buildTeamFrame, coversAllZones, FRAME_SIZE, teamFrameId, visibleLength } from "../frame";

const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const OWNER = "00000000-0000-4000-8000-0000000000a0";

describe("Elemental team frame", () => {
  const els = buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, editors: ["u2", OWNER, "u1", "u2"], now: 1 });
  const frame = els.find((e) => e.type === "frame")!;

  it("draws every evidence zone once, inside the frame", () => {
    expect(coversAllZones()).toBe(true);
    const zones = els.filter((e) => e.type === "rectangle");
    expect(zones.map((z) => (z.customData as { zone: string }).zone).sort()).toEqual([...EVIDENCE_ZONES].sort());
    for (const z of zones) {
      const b = z as unknown as { x: number; y: number; width: number; height: number };
      expect(b.x).toBeGreaterThanOrEqual(frame.x as number);
      expect(b.y).toBeGreaterThanOrEqual(frame.y as number);
      expect(b.x + b.width).toBeLessThanOrEqual((frame.x as number) + FRAME_SIZE.width);
      expect(b.y + b.height).toBeLessThanOrEqual((frame.y as number) + FRAME_SIZE.height);
      expect(z.frameId).toBe(teamFrameId(TEAM));
      expect(z.locked).toBe(true);
    }
  });

  it("zones do not overlap", () => {
    const zs = boardZones();
    for (const a of zs)
      for (const b of zs) {
        if (a === b) continue;
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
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
    });
    expect(frame.frameId).toBeNull();
  });

  it("indexes every element validly, in order, with the frame last", () => {
    const idx = els.map((e) => e.index);
    expect(idx.every(isValidIndex)).toBe(true);
    expect([...idx].sort()).toEqual(idx);
    expect(els[els.length - 1]).toBe(frame);
    expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
  });

  it("is the same every time it is built", () => {
    expect(buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, editors: ["u1", "u2"], now: 1 })).toEqual(els);
  });

  it("carries the plot label only, never a project or person", () => {
    const header = els.find((e) => (e.customData as Record<string, unknown>)[FRAME_TAG.header]);
    expect(header?.text).toBe(BOARD_COPY.header("water-03"));
    expect(() => buildTeamFrame({ teamId: TEAM, label: "Team Rocket", ownerId: OWNER })).toThrow(/plot label/);
    expect(plotLabel("fire", 7)).toBe("fire-07");
  });

  it("has no em dashes in its copy", () => {
    const all = [BOARD_COPY.hint, BOARD_COPY.header("x-01"), ...Object.values(BOARD_COPY.zones).flatMap((z) => [z.title, z.question])];
    for (const line of all) expect(line).not.toMatch(/—/);
  });
});

describe("zone labels", () => {
  it("wrap so no line runs past its zone", () => {
    const els = buildTeamFrame({ teamId: "0f8b7c1e-1111-4222-8333-444455556666", label: "fire-01", ownerId: "o", now: 1 });
    for (const z of boardZones()) {
      const label = els.find((e) => (e.customData as Record<string, unknown>).zoneLabel === z.zone)!;
      const lines = String(label.text).split("\n");
      expect(Math.max(...lines.map(visibleLength)) * 20 * 0.62).toBeLessThanOrEqual(z.width - 48);
      // Title and question stay above where notes start (ZONE_HEADER, 96).
      expect(12 + lines.length * 20 * 1.35).toBeLessThanOrEqual(96);
    }
  });
});
