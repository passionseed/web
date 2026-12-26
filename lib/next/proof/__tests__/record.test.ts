import { namesFor } from "..";
import type { Decision, Evidence, Project, World } from "../../types";
import { unreadWords } from "../../world/actions/staff";
import { reduce, type ActionName } from "../../world/reduce";
import { createWorld } from "../../world/seed";
import { readable } from "../../world/text";
import { canSee, knowsTeam, matchOf, opensFor, newInkFor, newVerdictFor, outsideView, projectRecordOf, recordOf, trustOf, weekOf } from "../record";

const day = (n: number, hour = 10) => `2026-12-${String(n).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00`;
const look = { hair: "bob" as const, hairColor: "#000", skin: "#000", top: "#000" };

function line(id: string, kind: Evidence["kind"], at: string, by: string[], more: Partial<Evidence> = {}): Evidence {
  return { id, projectId: "p1", kind, at, recordedAt: at, by, what: id, confirmations: [], reflections: [], ...more };
}
const yes = (byId: string, at = day(20)) => ({ byId, at, agrees: true });
const no = (byId: string, at = day(20)) => ({ byId, at, agrees: false });
const shown = { type: "count" as const, label: "x", count: 1, minutes: 1 };
const decide = (id: string, choice: Decision["choice"], at: string, why = "เพราะ", projectId = "p1"): Decision => ({
  id, projectId, byId: projectId === "p1" ? "shop" : "farm", at, choice, whyId: "x", why,
});
const project = (id: string, problemId: string, decisions: Decision[], uses: Record<string, number>): Project => ({
  id, problemId, teamId: "t1", startedAt: day(1), sketches: [], handovers: [], tryDays: [],
  decisions: decisions.filter((d) => d.projectId === id),
  tool: { tickets: [], counts: {}, done: {}, opened: {}, uses },
});

function world(evidence: Evidence[], decisions: Decision[] = [], uses: Record<string, number> = {}): World {
  const problem = (id: string, ownerId: string) => ({
    id, ownerId, placeId: "x", kindId: "other", title: id, days: [], timesPerDay: 1, minutesEach: 1, bahtEach: 0,
    today: "", marks: [], freeTimes: [], needs: [], state: "taken" as const, postedAt: day(1),
  });
  return {
    version: 1, now: day(20), seq: 0,
    people: [
      { id: "mind", nick: "มายด์", role: "maker", parentId: "mae", sharing: "private", look },
      { id: "te", nick: "เต้", role: "maker", look },
      { id: "other", nick: "อื่น", role: "maker", look },
      { id: "shop", nick: "ป้านวล", role: "partner", look },
      { id: "farm", nick: "ลุง", role: "partner", look },
      { id: "nan", nick: "พี่แนน", role: "mentor", canCheck: true, look },
      { id: "mae", nick: "แม่", role: "parent", look },
      { id: "uni", nick: "มหาลัย", role: "visitor", look },
    ],
    places: [],
    problems: [problem("a", "shop"), problem("b", "farm")],
    requests: [],
    teams: [
      { id: "t1", name: "เรือส้ม", boat: "orange", memberIds: ["mind", "te"], notes: [] },
      { id: "t2", name: "ใหม่", boat: "blue", memberIds: ["te", "other"], notes: [] },
    ],
    projects: [project("p1", "a", decisions, uses), project("p2", "b", decisions, {})],
    evidence, questions: [], inquiries: [], tips: [], events: [],
  };
}

describe("trust", () => {
  const e = line("x", "talk", day(1), ["mind"]);
  const w = world([]);
  it("only the partner turns a line to ink", () => {
    expect(trustOf(w, e)).toBe("said");
    expect(trustOf(w, { ...e, artifact: shown })).toBe("shown");
    expect(trustOf(w, { ...e, confirmations: [yes("te"), yes("nan")] })).toBe("said");
    expect(trustOf(w, { ...e, confirmations: [yes("shop")] })).toBe("confirmed");
    expect(trustOf(w, { ...e, projectId: "p2", confirmations: [yes("shop")] })).toBe("said");
  });
  it("the partner's latest word wins", () => {
    expect(trustOf(w, { ...e, confirmations: [yes("shop", day(2)), no("shop", day(3))] })).toBe("disputed");
    expect(trustOf(w, { ...e, confirmations: [no("shop", day(4)), yes("shop", day(5))] })).toBe("confirmed");
  });
  it("using what was handed over proves it arrived, unless the partner says otherwise", () => {
    const made = line("b", "build", day(1), ["mind"], { artifact: { type: "handover", version: 1 } });
    const used = (result: "stuck" | "notUsed", version = 1): World => {
      const town = world([made]);
      town.projects[0].tryDays = [{ date: "2026-12-02", version, result }];
      return town;
    };
    expect(trustOf(world([made]), made)).toBe("shown");
    expect(trustOf(used("stuck"), made)).toBe("confirmed");
    expect(trustOf(used("notUsed"), made)).toBe("shown");
    expect(trustOf(used("stuck", 2), made)).toBe("shown");
    expect(trustOf(used("stuck"), { ...made, confirmations: [no("shop")] })).toBe("disputed");
  });
  it("keeps who did it apart from whether it happened", () => {
    const backed = world([line("x", "build", day(1), ["mind"], { confirmations: [yes("te"), yes("mind"), yes("shop")] })]);
    expect(projectRecordOf(backed, "p1")!.lines[0].whoBackedBy).toEqual(["te"]);
  });
});

describe("what a project came to", () => {
  it("counts only days it was really used, and says when that is old news", () => {
    const tried = [line("t", "try", day(1), ["mind"])];
    expect(projectRecordOf(world(tried, [decide("d", "keep", day(1))]), "p1")!.outcome).toMatchObject({ state: "kept", usedOnDays: 0, stale: true });
    const used = world(tried, [decide("d", "keep", day(1))], { "2026-12-02": 3, "2026-12-03": 0, "2026-12-15": 1 });
    expect(projectRecordOf(used, "p1")!.outcome).toMatchObject({ usedOnDays: 2, stale: false });
  });
  it("a later stop wins, and the keep stays in the history", () => {
    const w = world(
      [line("t", "try", day(5), ["mind"]), line("after", "fix", day(13), ["mind"])],
      [decide("d", "keep", day(5)), decide("d2", "stop", day(12), "เครื่องกินที่")],
    );
    const r = projectRecordOf(w, "p1")!;
    expect(r.outcome).toMatchObject({ state: "stopped", decision: { why: "เครื่องกินที่" } });
    expect(r.outcome.afterwards.map((l) => l.id)).toEqual(["after"]);
    expect(r.decisions).toHaveLength(2);
  });
  it("ignores a decision from someone who isn't the partner", () => {
    const w = world([line("t", "try", day(5), ["mind"])], [{ ...decide("d", "keep", day(6)), byId: "mind" }]);
    expect(projectRecordOf(w, "p1")!.outcome.state).toBe("tried");
  });
  it("a disputed line leaves everything it fed", () => {
    const talk = line("talk", "talk", day(1), ["mind"], { confirmations: [yes("shop", day(2)), no("shop", day(3))] });
    const w = world([talk, line("b", "build", day(4), ["mind"])]);
    const r = recordOf(w, "mind")!;
    expect(r.projects[0].lines.map((l) => l.id)).toEqual(["b"]);
    expect(r.projects[0].disputed.map((l) => l.id)).toEqual(["talk"]);
    expect(r.did).toEqual([]);
    expect(weekOf({ ...w, now: day(5) }, "mind").own.map((l) => l.id)).toEqual(["b"]);
    expect(opensFor(w, "t1", { needs: [{ kind: "talked-first", count: 1 }] }).open).toBe(false);
  });
  it("does not repeat a decision that also has an evidence line", () => {
    const w = world([line("dl", "decision", day(5), ["mind"])], [decide("d", "keep", day(5))]);
    expect(projectRecordOf(w, "p1")!.lines).toEqual([]);
  });
});

describe("opening problems", () => {
  const needs = [{ kind: "partner-decided" as const, count: 1 }];
  const own = line("b", "build", day(1), ["mind"]);
  it("an honest stop opens as much as a keep, a stop with no reason doesn't", () => {
    expect(opensFor(world([own], [decide("d", "stop", day(3))]), "t1", { needs })).toEqual({ open: true, because: ["d"], missing: [] });
    expect(opensFor(world([own], [decide("d", "stop", day(3), "  ")]), "t1", { needs }).open).toBe(false);
  });
  it("nobody opens a door on a friend's work", () => {
    const w = world([own], [decide("d", "keep", day(3))]);
    expect(opensFor(w, "t1", { needs }).open).toBe(true);
    expect(opensFor(w, "t2", { needs })).toEqual({ open: false, because: [], missing: needs });
  });
  it("counts projects, not lines", () => {
    const two = [{ kind: "kept" as const, count: 2 }];
    const w = world([own], [decide("d", "keep", day(3)), decide("d2", "keep", day(9))]);
    expect(opensFor(w, "t1", { needs: two }).missing).toEqual([{ kind: "kept", count: 1 }]);
    const both = world([own, line("c", "build", day(1), ["te"], { projectId: "p2" })], [decide("d", "keep", day(3)), decide("e", "keep", day(4), "ดี", "p2")]);
    expect(opensFor(both, "t1", { needs: two }).open).toBe(true);
  });
  it("a door that opened stays open after a stop", () => {
    const w = world([own], [decide("d", "keep", day(3)), decide("d2", "stop", day(9))]);
    expect(opensFor(w, "t1", { needs: [{ kind: "kept", count: 1 }] }).open).toBe(true);
  });
  it("a fix counts only after the partner met the fixed version", () => {
    const need = { needs: [{ kind: "fixed-after-feedback" as const, count: 1 }] };
    const tried = line("t", "try", day(2), ["mind"]);
    const fix = line("f", "fix", day(3), ["mind"], { answers: "t" });
    expect(opensFor(world([tried, fix]), "t1", need).open).toBe(false);
    expect(opensFor(world([tried, fix], [decide("d", "keep", day(5))]), "t1", need).because).toEqual(["f", "d"]);
    expect(opensFor(world([tried, { ...fix, at: day(1) }], [decide("d", "keep", day(5))]), "t1", need).open).toBe(false);
  });
  it("a fix may point at the decision's evidence line", () => {
    const asked = line("ed", "decision", day(3), [], { artifact: { type: "decision", decisionId: "d" } });
    const w = world([own, asked, line("f", "fix", day(4), ["mind"], { answers: "ed" })], [decide("d", "fix", day(3)), decide("d2", "keep", day(6))]);
    expect(opensFor(w, "t1", { needs: [{ kind: "fixed-after-feedback", count: 1 }] }).because).toEqual(["f", "d2"]);
  });
  it("opens when nothing is needed, and survives unknown ids", () => {
    expect(opensFor(world([]), "nope", { needs: [] }).open).toBe(true);
    expect(opensFor(world([]), "nope", { needs }).open).toBe(false);
    expect(recordOf(world([]), "nope")).toBeNull();
    expect(projectRecordOf(world([]), "nope")).toBeNull();
  });
});

describe("a person's record", () => {
  it("splits own from the team, and someone who left keeps their work", () => {
    const w = world([line("a", "talk", day(1), ["mind", "te"]), line("b", "build", day(2), ["te"]), line("c", "sketch", day(2), ["other"])]);
    const r = recordOf(w, "mind")!.projects.find((p) => p.project.id === "p1")!;
    expect(r.own.map((l) => l.id)).toEqual(["a"]);
    expect(r.others.map((l) => l.id)).toEqual(["b", "c"]);
    expect(recordOf(w, "other")!.projects.map((p) => p.project.id)).toEqual(["p1"]);
  });
  it("picks what the partner confirmed over what the team says", () => {
    const w = world([line("b", "build", day(3), ["mind"]), line("t", "talk", day(1), ["mind"], { confirmations: [yes("shop")] })]);
    expect(recordOf(w, "mind")!.projects.find((p) => p.project.id === "p1")!.best!.id).toBe("t");
  });
  it("puts what they did alone before what they did with others", () => {
    const w = world([line("fix", "fix", day(3), ["mind", "te"]), line("draw", "sketch", day(2), ["mind"])]);
    expect(recordOf(w, "mind")!.projects.find((p) => p.project.id === "p1")!.best!.id).toBe("draw");
  });
  it("shows a before and after only when the partner counted both", () => {
    const tried = [line("t", "try", day(5), ["mind"]), line("b", "build", day(4), ["mind"])];
    const w = world(tried);
    expect(recordOf(w, "mind")!.unknowns).toContain("not-counted");
    w.projects[0].tryDays = [{ date: "2026-12-05", version: 1, result: "used" }];
    w.problems[0].marks = [1, 2, 3, 5, 6, 7].map((n) => ({ date: `2026-12-0${n}`, times: n < 5 ? 9 : 3 }));
    expect(projectRecordOf(w, "p1")!.measured).toMatchObject({ before: { perDay: 9 }, after: { perDay: 3 }, change: "less" });
    expect(recordOf(w, "mind")!.unknowns).not.toContain("not-counted");
    // Counted on three days of the trial, used on one of them: both are said.
    expect(projectRecordOf(w, "p1")!.measured).toMatchObject({ after: { days: 3 }, usedDays: 1 });
  });
  it("says what it can't tell yet", () => {
    expect(recordOf(world([line("b", "build", day(3), ["mind"])]), "mind")!.unknowns).toEqual(["nothing-confirmed", "not-tried-yet", "who-did-it-not-backed"]);
  });
});

describe("a parent's week", () => {
  it("finds what was new, and what is being waited for", () => {
    const w = world([
      line("old", "talk", day(2), ["mind"]),
      line("talk2", "talk", day(16), ["mind"]),
      line("visit", "visit", day(17), ["mind"], { adultId: "nan" }),
      line("build", "build", day(18), ["te"]),
    ]);
    const week = weekOf(w, "mind");
    expect(week.firsts.map((l) => l.id)).toEqual(["visit"]);
    expect(week.outside.map((o) => o.at.slice(0, 10))).toEqual(["2026-12-17", "2026-12-16"]);
    expect(week.outside[0]).toMatchObject({ adultId: "nan", with: [] });
    expect(week.team.map((l) => l.id)).toEqual(["build"]);
    expect(week.waitingOn).toEqual({ who: "partner-try", partnerId: "shop", projectId: "p1" });
    expect(weekOf({ ...w, now: day(31) }, "mind").quiet).toBe(true);
  });
});

describe("an outing on the parent's page", () => {
  const talk = line("talk", "talk", day(17, 10), ["mind", "te"], { adultId: "nan" });
  const visit = line("visit", "visit", day(17, 11), ["te", "mind"], { adultId: "nan" });
  const went = (checkedAt: string, meetDate: string) => {
    const w = world([talk, visit]);
    w.requests = [{
      id: "r", problemId: "a", teamId: "t1", guess: { text: "x", byId: "mind", checked: true }, whyId: "x", whyLine: "x", ask: "watch20",
      meet: { date: meetDate, time: "10:00" }, sentAt: day(15), state: "accepted", check: { byId: "nan", at: checkedAt, items: { place: true } },
    }];
    return weekOf(w, "mind").outside;
  };
  it("joins the talk and the visit of one day, and says who else went and who checked it first", () => {
    expect(went(day(16), "2026-12-17")).toEqual([
      { id: "visit", projectId: "p1", at: day(17, 10), with: ["te"], adultId: "nan", sample: false, check: { byId: "nan", at: day(16), items: { place: true } } },
    ]);
  });
  it("never says it was checked when the check came later or was for another day", () => {
    expect(went(day(18), "2026-12-17")[0].check).toBeUndefined();
    expect(went(day(16), "2026-12-16")[0].check).toBeUndefined();
  });
});

describe("the preview's sample button", () => {
  it("never turns to ink, even when the partner said yes or used it", () => {
    const visit = line("v", "visit", day(5), ["mind"], { sample: true, artifact: shown, confirmations: [yes("shop")] });
    const w = world([visit], [decide("d", "keep", day(9))]);
    expect(trustOf(w, visit)).toBe("shown");
    expect(trustOf(w, { ...visit, confirmations: [no("shop")] })).toBe("disputed");
    expect(newInkFor(w, "mind", "mind")).toEqual(["d"]);
    expect(recordOf(w, "mind")!.did).toEqual([]);
    expect(weekOf(world([visit]), "mind").waitingOn).toBeNull();
  });
  it("is never someone's first time, and never leads their record", () => {
    const w = world([line("s", "sketch", day(18), ["mind"], { sample: true }), line("t", "talk", day(17), ["mind", "te"])]);
    expect(weekOf(w, "mind").firsts.map((l) => l.id)).toEqual(["t"]);
    expect(recordOf(w, "mind")!.projects.find((p) => p.project.id === "p1")!.best!.id).toBe("t");
  });
});

describe("who may look", () => {
  const w = world([line("b", "build", day(3), ["mind"])]);
  it("is closed to outsiders until it is shared", () => {
    for (const id of ["mind", "te", "mae", "nan"]) expect(canSee(w, id, "mind")).toBe(true);
    for (const id of ["uni", "shop", "farm", "other", "nope"]) expect(canSee(w, id, "mind")).toBe(false);
    const shared = { ...w, people: w.people.map((p) => (p.id === "mind" ? { ...p, sharing: "shared" as const } : p)) };
    expect(canSee(shared, "uni", "mind")).toBe(true);
    expect(canSee(shared, "farm", "mind")).toBe(false);
    expect(knowsTeam(w, "shop", "p1")).toBe(true);
    expect(knowsTeam(w, "farm", "p1")).toBe(false);
    expect(knowsTeam(w, "uni", "p1")).toBe(false);
    expect(knowsTeam(shared, "uni", "p1")).toBe(true);
  });
});

describe("a project as the town reads it", () => {
  it("tells every team's story without one maker's name, note or promise", () => {
    const town = createWorld();
    const makers = town.people.filter((p) => p.role === "maker");
    expect(town.projects.length).toBeGreaterThan(3);
    for (const { id } of town.projects) {
      const { lines, disputed, decisions, outcome, project } = outsideView(projectRecordOf(town, id)!);
      expect(lines.length).toBeGreaterThan(0);
      const told = JSON.stringify({ lines, disputed, decisions, outcome, promise: project.promise });
      for (const maker of makers) for (const name of [`"${maker.id}"`, maker.nick]) expect(told).not.toContain(name);
      expect(told).not.toMatch(/"(learned|note|words)":/);
    }
    const stopped = town.projects.map((p) => outsideView(projectRecordOf(town, p.id)!)).find((r) => r.outcome.state === "stopped")!;
    expect(stopped.outcome.decision?.why).toBe("ในแปลงไม่มีสัญญาณ เปิดไม่ขึ้น");
  });
});

describe("finding people by what happened", () => {
  it("shows the fix that matched, and what was asked for", () => {
    const talk = line("t", "talk", day(1), ["mind"], { confirmations: [yes("shop")] });
    const fix = line("f", "fix", day(4), ["mind"], { answers: "d" });
    const w = world([talk, fix], [decide("d", "fix", day(3), "ตัวเล็กไป"), decide("d2", "keep", day(6))]);
    expect(matchOf(recordOf(w, "mind")!, "fixed-after-feedback")).toMatchObject({ line: { id: "f" }, asked: { why: "ตัวเล็กไป" } });
    expect(matchOf(recordOf(w, "mind")!, "kept")!.line.id).toBe("f");
    const byTe = world([talk, { ...fix, by: ["te"] }], [decide("d", "fix", day(3)), decide("d2", "keep", day(6))]);
    expect(recordOf(byTe, "mind")!.did.map((d) => d.kind)).not.toContain("fixed-after-feedback");
  });
});

describe("a maker's own words", () => {
  it("wait for our team before a parent or a visitor can read them", () => {
    let town = createWorld();
    const act = (by: string, name: ActionName, input: never) => {
      const next = reduce(town, by, name, input);
      if (!next.outcome.ok) throw new Error(next.outcome.why);
      town = next.world;
    };
    const mine = town.evidence.find((e) => e.kind === "visit" && e.by.includes("mind"))!.id;
    act("mind", "addReflection", { evidenceId: mine, text: "จะไปตอนเช้า" } as never);
    const words = () => town.evidence.find((e) => e.id === mine)!.reflections.at(-1)!;
    const readers = () => ["mind", "te", "nan", "mae", "prang"].filter((id) => readable(words(), town, id));
    expect(readers()).toEqual(["mind", "te", "nan"]);
    const waiting = unreadWords(town).find((item) => item.ref.in === "reflection")!;
    expect(waiting.words.text).toBe("จะไปตอนเช้า");
    act("nan", "checkWords", { ref: waiting.ref, answer: "pass" } as never);
    expect(readers()).toEqual(["mind", "te", "nan", "mae", "prang"]);
    expect(reduce(town, "mind", "addReflection", { evidenceId: mine, text: "โทรมา 0812345678" }).outcome.ok).toBe(false);
  });
});

describe("names a visitor may see", () => {
  it("hides teammates whose parents haven't said yes", () => {
    const w = world([]);
    const shared = { ...w, people: w.people.map((p) => (p.id === "mind" ? { ...p, sharing: "shared" as const } : p)) };
    expect(namesFor(shared, "uni", ["mind", "te"])).toBe("มายด์กับเพื่อนในทีม");
    expect(namesFor(shared, "uni", ["mind", "te", "other"])).toBe("มายด์กับเพื่อนในทีม 2 คน");
    expect(namesFor(shared, "uni", ["nan"])).toBe("พี่แนน");
    expect(namesFor(shared, "te", ["mind", "te", "other"])).toBe("มายด์ เต้ และอื่น");
  });
});

describe("news in ink", () => {
  it("is new once for each reader, and never for someone who may not look", () => {
    const talk = line("talk", "talk", day(1), ["mind"], { confirmations: [yes("shop")] });
    const w = world([talk, line("b", "build", day(4), ["mind"])], [decide("d", "fix", day(5)), decide("d2", "keep", day(9))]);
    expect(newInkFor(w, "mind", "mind")).toEqual(["talk", "d", "d2"]);
    expect(newInkFor(w, "uni", "mind")).toEqual([]);
    expect(newVerdictFor(w, "mae", "mind")?.id).toBe("d2");
    const read = { ...w, people: w.people.map((p) => (p.id === "mind" ? { ...p, seenInk: ["talk", "d", "d2"] } : p)) };
    expect(newInkFor(read, "mind", "mind")).toEqual([]);
    expect(newVerdictFor(read, "mind", "mind")).toBeUndefined();
    expect(newVerdictFor(read, "mae", "mind")?.id).toBe("d2");
  });
});
