import type { BeforeStartAdminMember, BeforeStartAdminReg } from "@/lib/hackathon/elemental/before-start-admin";
import { summarizeHandIns, type AdminHandIn } from "@/lib/hackathon/elemental/hand-ins-admin";

const ready: BeforeStartAdminMember = {
  id: "m1",
  name: "ต้น",
  parent: "agreed",
  parentLinkLive: true,
  parentEmailedAt: null,
  parentDecidedAt: null,
  answered: true,
  offline: null,
};

function reg(id: string, teamId: string | null, teamName: string | null, members: BeforeStartAdminMember[]): BeforeStartAdminReg {
  return { id, teamId, teamName, paidAt: null, linkedAt: "2026-12-01T00:00:00Z", solo: false, members };
}

function handIn(teamKey: string, updatedAt: string, extra: Partial<AdminHandIn> = {}): AdminHandIn {
  return {
    id: `id-${teamKey}`,
    isPublished: false,
    teamKey,
    teamId: teamKey.startsWith("reg:") ? null : teamKey,
    projectName: `p-${teamKey}`,
    videoUrl: "https://youtu.be/x",
    description: "d",
    prototypeUrl: null,
    submittedAt: "2026-12-09T00:00:00Z",
    updatedAt,
    submittedBy: "ต้น",
    ...extra,
  };
}

describe("summarizeHandIns", () => {
  const regs = [
    reg("r1", "t1", "ทีมดินดี", [ready]),
    reg("r2", "t1", "ทีมดินดี", [{ ...ready, name: "ปราง" }]),
    reg("r3", "t2", "ทีมน้ำใส", [{ ...ready, name: "ฟ้า", parent: "declined" }]),
    reg("r6", "t4", "ทีมลม", [{ ...ready, name: "ซี", parent: "waiting" }]),
    reg("r4", "t3", null, [{ ...ready, name: "บี" }]),
    reg("r5", null, null, [{ ...ready, name: "เอ" }]),
  ];

  it("lists hand-ins newest first with their team name and bot clip", () => {
    const s = summarizeHandIns(regs, [handIn("t1", "2026-12-09T01:00:00Z"), handIn("reg:r5", "2026-12-10T01:00:00Z")], new Map([["t1", "https://clip"]]));
    expect(s.handIns.map((h) => [h.team, h.botClipUrl])).toEqual([
      ["เอ", null],
      ["ทีมดินดี", "https://clip"],
    ]);
  });

  it("lists teams without a hand-in, ready ones before locked ones, and counts them", () => {
    const s = summarizeHandIns(regs, [handIn("t1", "2026-12-09T01:00:00Z")], new Map([["t3", "https://clip3"]]));
    expect(s.missing.map((m) => [m.team, m.locked, m.botClipUrl])).toEqual([
      // A parent who hasn't answered doesn't lock the team (Angpao, 2026-12-10); a parent's no does.
      ["ทีมลม", false, null],
      ["บี", false, "https://clip3"],
      ["เอ", false, null],
      ["ทีมน้ำใส", true, null],
    ]);
    expect(s.counts).toEqual({ teams: 5, handedIn: 1, missing: 4, missingLocked: 1, botOnly: 1 });
  });

  it("keeps a hand-in whose team isn't among the paid sign-ups, without counting it", () => {
    const s = summarizeHandIns(regs, [handIn("t9", "2026-12-09T01:00:00Z")]);
    expect(s.handIns[0].team).toBe("team not in paid sign-ups");
    expect(s.counts.handedIn).toBe(0);
  });

  it("groups members of one team across sign-ups", () => {
    const s = summarizeHandIns(regs, []);
    expect(s.missing.find((m) => m.key === "t1")?.members).toEqual(["ต้น", "ปราง"]);
  });
});
