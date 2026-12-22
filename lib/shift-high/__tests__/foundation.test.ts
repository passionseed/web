import { BLOCK_IDS, BLOCKS } from "@/lib/content/shift-high/blocks";

import { type BlockState, foundation, judgeBlock, reached, riskiest, setBlock, strength, traceBack } from "../foundation";
import { SAMPLE_TEAMS } from "../loopSample";

const state = (level: BlockState["level"]): BlockState => ({ level, evidence: { text: "x", item: null }, verdict: null });
const verdict = { why: null, mentor: "พี่", at: "2027-01-21T17:00:00+07:00" };

describe("the foundation check", () => {
  it("has one block list, roots first, that follows the stops", () => {
    expect(BLOCKS.map((b) => b.id)).toEqual([...BLOCK_IDS]);
    const stops = BLOCKS.map((b) => b.stop);
    expect(stops).toEqual([...stops].sort((a, b) => a - b));
    expect(reached(1).map((b) => b.id)).toEqual(["who", "problem"]);
  });

  it("counts a block with no evidence, or one a mentor questions, as a guess", () => {
    expect(strength({ level: "seen", evidence: null, verdict: null })).toBe(0);
    expect(strength(state("seen"))).toBe(2);
    expect(strength({ ...state("seen"), verdict: { ...verdict, kind: "questioned" } })).toBe(0);
    expect(strength({ ...state("heard"), verdict: { ...verdict, kind: "confirmed" } })).toBe(1);
  });

  it("names the weakest block reached, and the root of equals", () => {
    const known = foundation({ who: state("heard"), problem: state("heard"), today: state("seen") });
    expect(riskiest(known, 2).id).toBe("who");
    expect(riskiest(known, 3).id).toBe("promise");
  });

  it("traces a poor reaction down to the roots", () => {
    const known = foundation({ who: state("guess"), problem: state("heard"), today: state("heard"), promise: state("seen"), works: state("seen") });
    const { path, fix } = traceBack(known, 5);
    expect(path.map((b) => b.id)).toEqual(["works", "promise", "today", "problem", "who"]);
    expect(fix.id).toBe("who");
  });

  it("asks for a mentor's eyes again when the evidence changes", () => {
    const judged = judgeBlock(foundation({ who: state("heard") }), "who", { ...verdict, kind: "questioned" });
    expect(setBlock(judged, "who", "seen", { text: "y", item: null }).who).toEqual({ level: "seen", evidence: { text: "y", item: null }, verdict: null });
    expect(setBlock(judged, "who", "seen", null).who.level).toBe("guess");
  });

  it("finds the too-broad target group in teams ก and ข, and is wrong about team จ, whose evidence points at another block", () => {
    const lukewarm = SAMPLE_TEAMS.filter((team) => team.sends.at(-1)?.reaction === "lukewarm");
    expect(lukewarm.map((team) => [team.id, traceBack(team.foundation, 5).fix.id])).toEqual([["a", "who"], ["b", "who"], ["e", "today"]]);
  });
});
