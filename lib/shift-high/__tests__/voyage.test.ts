import { SKILLS as LIVE_SKILLS } from "@/lib/content/shift-high/skills";
import { CIRCLES, FIRST_LOOP, HOLE, NO_RESULTS, PLANETS, PLANETS_A_LOOP, PROMPTS } from "@/lib/content/shift-high/voyage";
import { LEVEL_COPY, PEOPLE_COPY, skillAt, SKILLS, skillsOf, STOP_COPY } from "@/lib/content/shift-high/voyage-skills";

import { beforeClass, captainsMax, closeLoop, dayName, finished, flyLoop, giveOk, haveMet, isGuided, isQuiet, type LandingDraft, lastTimeAt, leaveHole, type LevelDraft, levelIn, loopNumber, mentorList, openLoop, parkShip, peopleMet, type Plan, planGap, replyTo, startAhead, stillToLead, timesMet, usedIn, type Voyage, waitsForOk, waitsForReply, weekFrom } from "../voyage";
import { SAMPLE_VOYAGES } from "../voyageSample";

const teamOf = (id: string) => SAMPLE_VOYAGES.find((team) => team.id === id)!;
const plan = (part: Partial<Plan> = {}): Plan => ({ captains: ["เอ"], question: "มีใครเจอจริงไหม", why: "ไม่มีใครเจอก็จบ", way: "ask", planets: [1, 3], guess: "ทุกคนลืม", circle: "near", role: "คนดูแลแปลง", day: "2027-01-06", ...part });
const landing = (part: Partial<LandingDraft> = {}): LandingDraft => ({ proof: "result", people: 1, did: "รดน้ำแค่แปลงใกล้ก๊อก", think: "ที่ยากคือน้ำไปไม่ถึง", ...part });
const flown = (team: Voyage, planets: number[]) => closeLoop(flyLoop(team, plan({ planets })), landing());

describe("planning a loop", () => {
  it("needs a captain, a question, one to three planets, a guess, someone in the circle and a day", () => {
    const team = teamOf("new");
    expect(flyLoop(team, plan()).loops).toHaveLength(1);
    const broken: Partial<Plan>[] = [{ captains: [] }, { captains: ["ใครไม่รู้"] }, { question: " " }, { way: undefined }, { planets: [] }, { planets: [1, 2, 3, 4] }, { planets: [9] }, { guess: "" }, { circle: undefined }, { role: "" }, { day: "" }, { day: undefined }];
    for (const part of broken) expect(flyLoop(team, plan(part)).loops).toHaveLength(0);
    expect(planGap(team, plan({ planets: [2, 2, 2] }), "planets")).toBeNull();
  });

  it("puts people who live the problem at work first, and the inner circle last", () => {
    expect(CIRCLES.map((item) => item.value)).toEqual(["work", "post", "near"]);
  });

  it("offers the people the team has already met, each once, the latest first", () => {
    expect(peopleMet(teamOf("new"))).toEqual([]);
    expect(peopleMet(teamOf("three"))).toEqual([{ circle: "near", role: "ครูห้องสมุด" }]);
    const team = closeLoop(flyLoop(teamOf("one"), plan({ captains: ["อี"], circle: "near", role: "พี่สาว", day: "2027-01-12" })), landing());
    expect(peopleMet(team).map((one) => one.role)).toEqual(["พี่สาว", "เพื่อนที่เพิ่งย้ายมาเทอมนี้"]);
  });

  it("changes the plan of the loop being flown instead of opening a second one", () => {
    const team = flyLoop(flyLoop(teamOf("new"), plan()), plan({ role: "คนอื่น", captains: ["บี"] }));
    expect(team.loops).toHaveLength(1);
    expect(openLoop(team)).toMatchObject({ role: "คนอื่น", captains: ["บี"] });
  });

  it("lets a pair lead only in a team of four or more, and knows who still has to", () => {
    expect(captainsMax(teamOf("three"))).toBe(1);
    expect(captainsMax(teamOf("one"))).toBe(2);
    expect(stillToLead(teamOf("one"))).toEqual(["อี", "โอ"]);
    expect(stillToLead(teamOf("three"))).toEqual([]);
    expect(flyLoop(teamOf("new"), plan({ captains: ["เอ", "บี"] })).loops).toHaveLength(0);
  });

  it("offers a week from today, with class nights marked and breaks closed", () => {
    const week = weekFrom("2027-01-05T20:00:00+07:00");
    expect(week.map(({ day }) => day.slice(-2))).toEqual(["05", "06", "07", "08", "09", "10", "11"]);
    expect(week.filter((choice) => choice.class).map(({ day }) => day.slice(-2))).toEqual(["06", "09", "11"]);
    expect(week.filter((choice) => choice.today)).toHaveLength(1);
    expect(weekFrom("2027-01-29T10:00:00+07:00").filter((choice) => choice.off).map(({ day }) => day)).toEqual(["2027-01-30", "2027-01-31", "2027-02-01"]);
  });

  it("says which class comes next", () => {
    const now = "2027-01-04T21:00:00+07:00";
    expect(beforeClass("2027-01-08", now)).toBe("ก่อนคลาสเสาร์");
    expect(beforeClass("2027-01-06", now)).toBe("ก่อนคลาสคืนนั้น");
    // Tonight's class has started already.
    expect(beforeClass("2027-01-04", now)).toBe("ก่อนคลาสพุธ");
    expect(beforeClass("2027-01-29", now)).toBe("ก่อนคลาสพุธ");
  });

  it("flies without a day, asks for no yes until there is one, and is never called quiet", () => {
    const team = flyLoop(teamOf("new"), plan({ circle: "work", day: null }));
    expect(openLoop(team)!.day).toBeNull();
    expect(waitsForOk(openLoop(team)!)).toBe(false);
    expect(isQuiet({ ...team, now: "2027-01-20T10:00:00+07:00" })).toBe(false);
    expect(waitsForOk(openLoop(flyLoop(team, plan({ circle: "work" })))!)).toBe(true);
    expect(finished(closeLoop(team, landing()))).toHaveLength(1);
    expect(dayName(null)).toBe("ยังไม่ได้นัด");
  });
});

it("names a day the same way everywhere", () => {
  expect(["2027-01-06", "2027-02-07"].map(dayName)).toEqual(["พ. 6 ม.ค.", "อา. 7 ก.พ."]);
});

describe("closing a loop", () => {
  const flying = flyLoop(teamOf("new"), plan());

  it("takes only the result of what the team chose to do, never an older story or praise", () => {
    for (const part of [{ proof: null }, ...NO_RESULTS.map(({ value }) => ({ proof: value })), { people: 0 }, { people: 1.5 }, { did: "  " }, { think: "" }]) {
      expect(closeLoop(flying, landing(part))).toBe(flying);
    }
    const team = closeLoop(flying, landing());
    expect(finished(team)).toHaveLength(1);
    expect(loopNumber(team)).toBe(2);
    expect(openLoop(team)).toBeUndefined();
  });

  it("needs nothing built, whichever way the team picked", () => {
    for (const way of ["ask", "watch", "build"] as const) expect(finished(closeLoop(flyLoop(teamOf("new"), plan({ way })), landing()))).toHaveLength(1);
  });

  it("asks why this guess matters from loop 2 on, and opens on any of the four questions", () => {
    const team = closeLoop(flying, landing());
    expect(flyLoop(teamOf("new"), plan({ why: "" })).loops).toHaveLength(1);
    expect(flyLoop(team, plan({ why: " " }))).toBe(team);
    for (const { ask } of PROMPTS) expect(flyLoop(team, plan({ question: ask })).loops).toHaveLength(2);
  });

  it("has no last loop", () => {
    let team = teamOf("new");
    for (let i = 0; i < 12; i++) team = flown(team, [1]);
    expect(loopNumber(team)).toBe(13);
  });

  it("never waits for a mentor: the next loop opens at once", () => {
    const team = closeLoop(flying, landing());
    expect(waitsForReply(team)).toBe(true);
    expect(flyLoop(team, plan({ planets: [7] })).loops).toHaveLength(2);
  });

  it("happens after the test, so the next day offered is not before it", () => {
    expect(closeLoop(flying, landing()).now).toContain("2027-01-06T20:00");
  });
});

describe("meeting someone new", () => {
  const shop = plan({ circle: "work", role: "เจ้าของร้าน" });

  it("waits for a mentor's yes, which a post or someone close does not", () => {
    const waits = (circle: Plan["circle"]) => waitsForOk(openLoop(flyLoop(teamOf("new"), plan({ circle })))!);
    expect([waits("work"), waits("post"), waits("near")]).toEqual([true, false, false]);
    expect(openLoop(giveOk(flyLoop(teamOf("new"), shop), "พี่"))!.okBy).toBe("พี่");
  });

  it("asks again when the person or the day changes, and not when only the guess does", () => {
    const allowed = giveOk(flyLoop(teamOf("new"), shop), "พี่");
    expect(openLoop(flyLoop(allowed, { ...shop, guess: "เดาใหม่" }))!.okBy).toBe("พี่");
    for (const part of [{ role: "เจ้าของร้านอื่น" }, { day: "2027-01-07" }]) expect(waitsForOk(openLoop(flyLoop(allowed, { ...shop, ...part }))!)).toBe(true);
  });
});

describe("the guess", () => {
  it("can change until the team has met the person, then stays as it was", () => {
    const flying = flyLoop(teamOf("new"), plan({ guess: "เดาแรก" }));
    expect(openLoop(flyLoop(flying, plan({ guess: "เดาใหม่" })))!.guess).toBe("เดาใหม่");
    const met = haveMet(flying);
    expect(openLoop(flyLoop(met, plan({ guess: "แก้ทีหลัง", day: "2027-01-07" })))).toMatchObject({ guess: "เดาแรก", day: "2027-01-07", met: true });
    expect(closeLoop(met, landing()).loops[0].guess).toBe("เดาแรก");
  });

  it("starts again for someone else, who the team has not met", () => {
    const met = haveMet(flyLoop(teamOf("new"), plan({ guess: "เดาแรก" })));
    expect(openLoop(flyLoop(met, plan({ role: "คนอื่น", guess: "เดาคนใหม่" })))).toMatchObject({ guess: "เดาคนใหม่", met: false });
  });
});

describe("a team that is ahead", () => {
  const before = { circle: "work" as const, role: "เจ้าของร้าน", did: "ชี้โต๊ะที่เต็ม", think: "ร้านก็เสียลูกค้า" };

  it("keeps what it knew, skips our loop 1 and can go back to that person", () => {
    const team = startAhead(teamOf("new"), before);
    expect(isGuided(teamOf("new"))).toBe(true);
    expect(isGuided(team)).toBe(false);
    expect(finished(team)).toHaveLength(0);
    expect(peopleMet(team)).toEqual([{ circle: "work", role: "เจ้าของร้าน" }]);
    // It picks its own question, so it says why.
    expect(flyLoop(team, plan({ why: "" })).loops).toHaveLength(0);
  });

  it("has to write all of it", () => {
    for (const part of [{ role: " " }, { did: "" }, { think: "" }]) expect(startAhead(teamOf("new"), { ...before, ...part }).before).toBeNull();
  });
});

describe("planets", () => {
  it("count as used only once a finished loop used them", () => {
    const start = teamOf("new");
    expect(PLANETS.flatMap((planet) => usedIn(start, planet.n))).toEqual([]);
    expect(usedIn(flyLoop(start, plan({ planets: [1] })), 1)).toEqual([]);
    expect(usedIn(flown(flown(start, [1]), [1, 3]), 1)).toEqual([1, 2]);
  });

  it("start the first loop on 1, 3 and 5", () => {
    expect(FIRST_LOOP.planets).toEqual([1, 3, 5]);
    expect(PLANETS.map((planet) => planet.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(PLANETS_A_LOOP).toEqual({ min: 1, max: 3 });
  });
});

describe("the black hole", () => {
  it("keeps the loop, and the team leaves by itself or by closing a loop", () => {
    const parked = parkShip(flyLoop(teamOf("new"), plan()), "ไม่มีใครตอบ");
    expect(parked.stuck).toBe("ไม่มีใครตอบ");
    expect(openLoop(parked)).toBeDefined();
    expect(leaveHole(parked).stuck).toBeNull();
    expect(closeLoop(parked, landing()).stuck).toBeNull();
  });
});

describe("the mentor side", () => {
  it("lists stuck teams, then quiet ones, then finished loops without a reply", () => {
    const { waiting, flying } = mentorList(SAMPLE_VOYAGES);
    expect(waiting.map((team) => team.id)).toEqual(["stuck", "real", "quiet", "one"]);
    expect(flying.map((team) => team.id)).toEqual(["new", "three", "eight"]);
    expect(isQuiet(teamOf("quiet"))).toBe(true);
  });

  it("writes on the finished loop even when the team has flown on", () => {
    const ahead = flyLoop(teamOf("one"), plan({ captains: ["อี"], day: "2027-01-12" }));
    const answered = replyTo(ahead, "พี่", "เขาไปผิดตึกตอนไหน");
    expect(answered.loops[0].replies).toHaveLength(1);
    expect(answered.loops[1].replies).toHaveLength(0);
    expect(waitsForReply(answered)).toBe(false);
    expect(replyTo(teamOf("new"), "พี่", "x")).toEqual(teamOf("new"));
  });
});

describe("levels and people met", () => {
  const given: LevelDraft = { who: ["ซี", "ดี"], skill: "user-test", level: 1, saw: "นั่งดูจนจบ" };

  it("takes a level only for this team's students, a skill of that loop, and with what the mentor saw", () => {
    const team = teamOf("one");
    for (const part of [{ who: [] }, { who: ["ใครไม่รู้"] }, { skill: null }, { skill: "ai-build" as const }, { level: null }, { saw: "  " }]) expect(replyTo(team, "พี่", "ดีมาก", { ...given, ...part })).toBe(team);
    expect(replyTo(team, "พี่", "", { ...given, skill: "help-a-team" }).loops[0].replies[0]).toMatchObject({ text: "", level: { skill: "help-a-team" } });
    expect(waitsForReply(replyTo(team, "พี่", "", given))).toBe(false);
    // Nothing has been done yet in a loop that is still being flown.
    expect(replyTo(teamOf("quiet"), "พี่", "", { ...given, who: ["เค"] })).toBe(teamOf("quiet"));
  });

  it("shows the highest level, the latest first, and never holds a loop back", () => {
    let team = replyTo(teamOf("one"), "พี่", "", given);
    expect(levelIn(team, "user-test")).toMatchObject({ level: 1, who: ["ซี", "ดี"], mentor: "พี่" });
    team = replyTo(team, "พี่", "", { ...given, who: ["อี"], level: 2 });
    team = replyTo(team, "พี่", "", { ...given, who: ["โอ"] });
    expect(levelIn(team, "user-test")).toMatchObject({ level: 2, who: ["อี"] });
    expect(levelIn(teamOf("one"), "user-test")).toBeNull();
    expect(flyLoop(teamOf("one"), plan({ captains: ["อี"], day: "2027-01-12" })).loops).toHaveLength(2);
  });

  it("counts every person met, someone met again too, and says how the last visit went", () => {
    expect([timesMet(teamOf("new")), timesMet(teamOf("real")), timesMet(teamOf("three")), timesMet(teamOf("eight"))]).toEqual([0, 1, 3, 11]);
    expect(lastTimeAt(teamOf("three"), 5)?.did).toContain("9 ใบ");
    expect(lastTimeAt(teamOf("three"), 6)).toBeNull();
  });
});

describe("the nine skills", () => {
  it("has one on every planet and two for every loop, each with two levels", () => {
    expect(SKILLS).toHaveLength(9);
    expect(PLANETS.map(({ n }) => skillAt(n).tasks)).toEqual(PLANETS.map(({ first, deeper }) => [first, deeper]));
    expect(skillsOf([5, 6]).map(({ id }) => id)).toEqual(["user-test", "go-back", "assumptions", "help-a-team"]);
  });

  it("never asks for a nickname, here or on the live skills", () => {
    expect(JSON.stringify([SKILLS, LIVE_SKILLS])).not.toContain("ชื่อเล่น");
  });
});

it("uses no em or en dashes and never says pilot", () => {
  const words = JSON.stringify([SKILLS, STOP_COPY, PEOPLE_COPY, LEVEL_COPY, PROMPTS, PLANETS, HOLE, FIRST_LOOP, SAMPLE_VOYAGES]);
  expect(words).not.toMatch(/[—–]|pilot/i);
});
