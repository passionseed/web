import { BRANCHES, SKILLS, STATIONS, skillById } from "../index";
import { STATION_TOOLS } from "../station-tools";

const STATION_NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Every string anywhere in the content, with a path for readable failures. */
function strings(value: unknown, path: string): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, i) => strings(item, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => strings(item, `${path}.${key}`));
  }
  return [];
}

const ALL_STRINGS = strings({ BRANCHES, SKILLS, STATIONS }, "content");

describe("SHIFT High skill tree", () => {
  it("has 4 to 7 branches with unique ids", () => {
    expect(BRANCHES.length).toBeGreaterThanOrEqual(4);
    expect(BRANCHES.length).toBeLessThanOrEqual(7);
    const ids = BRANCHES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has unique kebab-case skill ids", () => {
    const ids = SKILLS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("puts every skill in a real branch, and every branch has skills", () => {
    const branchIds = new Set(BRANCHES.map((b) => b.id));
    for (const skill of SKILLS) expect(branchIds.has(skill.branch)).toBe(true);
    for (const branch of BRANCHES) {
      expect(SKILLS.some((s) => s.branch === branch.id)).toBe(true);
    }
  });

  it.each(SKILLS.map((s) => [s.id, s] as const))("%s has 2 to 6 levels numbered 1..n", (_id, skill) => {
    expect(skill.levels.length).toBeGreaterThanOrEqual(2);
    expect(skill.levels.length).toBeLessThanOrEqual(6);
    expect(skill.levels.map((l) => l.level)).toEqual(skill.levels.map((_, i) => i + 1));
  });

  it("only requires skills that exist, never itself, with no cycles", () => {
    for (const skill of SKILLS) {
      for (const required of skill.requires ?? []) {
        expect(skillById(required)).toBeDefined();
        expect(required).not.toBe(skill.id);
      }
    }
    const visiting = new Set<string>();
    const done = new Set<string>();
    const visit = (id: string) => {
      if (done.has(id)) return;
      expect(visiting.has(id)).toBe(false);
      visiting.add(id);
      for (const required of skillById(id)?.requires ?? []) visit(required);
      visiting.delete(id);
      done.add(id);
    };
    for (const skill of SKILLS) visit(skill.id);
  });

  it("only trains stations 1 to 12", () => {
    for (const skill of SKILLS) {
      expect(skill.stations.length).toBeGreaterThan(0);
      for (const n of skill.stations) expect(STATION_NUMBERS).toContain(n);
    }
  });

  it("only links lessons that exist", () => {
    const lessons = [
      "system-map",
      "three-circles",
      "mom-test",
      "people-to-ideas",
      "test-before-build",
      "six-steps",
      "tablet-storyboard",
      "install-seedstack",
      "make-it-yours",
      "pollution-evidence",
    ];
    for (const skill of SKILLS) {
      for (const link of skill.learn ?? []) {
        const match = /^\/hackathon\/island\/learn\/([a-z-]+)$/.exec(link.href);
        expect(lessons).toContain(match?.[1]);
      }
    }
  });

  it("skillById finds a skill and returns undefined for unknown ids", () => {
    expect(skillById("find-people")?.nameEn).toBe("Talking to the right people");
    expect(skillById("nope")).toBeUndefined();
  });
});

describe("SHIFT High stations", () => {
  it("has stations 1 to 12, each once, in order", () => {
    expect(STATIONS.map((s) => s.n)).toEqual(STATION_NUMBERS);
  });

  it("puts each station on the right planet", () => {
    const planetOf = (n: number) => (n <= 4 ? 1 : n <= 6 ? 2 : n <= 8 ? 3 : 4);
    for (const station of STATIONS) expect(station.planet).toBe(planetOf(station.n));
  });

  it("gives every station 2 to 3 checks and at least one skill", () => {
    for (const station of STATIONS) {
      expect(station.cleared.length).toBeGreaterThanOrEqual(2);
      expect(station.cleared.length).toBeLessThanOrEqual(3);
      expect(station.skills.length).toBeGreaterThan(0);
      expect(new Set(station.skills).size).toBe(station.skills.length);
    }
  });

  it("has P'Seed say how we help: one thing to do now, and what a mentor does at the next team session", () => {
    for (const station of STATIONS) {
      expect(station.seed.now.length).toBeGreaterThan(0);
      expect([station.n, station.seed.next.includes("รอบคุยทีม")]).toEqual([station.n, true]);
      // Only help that is real: no investors, money or private chats are promised.
      for (const line of [station.seed.now, station.seed.next]) {
        expect([station.n, /นักลงทุน|ทุนให้|บาท|ส่วนตัว|แชตส่วนตัว|ทักแชต/.test(line)]).toEqual([station.n, false]);
      }
    }
  });

  it("points only at real skills, and agrees with each skill's own station list", () => {
    for (const station of STATIONS) {
      for (const id of station.skills) expect(skillById(id)).toBeDefined();
      const fromSkills = SKILLS.filter((s) => s.stations.includes(station.n)).map((s) => s.id);
      expect([...station.skills].sort()).toEqual(fromSkills.sort());
    }
  });
});

describe("SHIFT High copy rules", () => {
  it("has no empty strings", () => {
    for (const [path, text] of ALL_STRINGS) expect([path, text.trim().length > 0]).toEqual([path, true]);
  });

  it("never uses an em dash or an en dash", () => {
    for (const [path, text] of ALL_STRINGS) expect([path, /[—–]/.test(text)]).toEqual([path, false]);
  });

  it("never uses the word น้องๆ", () => {
    for (const [path, text] of ALL_STRINGS) expect([path, text.includes("น้องๆ")]).toEqual([path, false]);
  });

  it("asks who someone is, never for a real person's name or nickname", () => {
    for (const [path, text] of [...ALL_STRINGS, ...strings(STATION_TOOLS, "tools")]) expect([path, /ชื่อเล่น|ชื่อคนที่/.test(text)]).toEqual([path, false]);
  });

  it("keeps every field to one short sentence", () => {
    for (const [path, text] of ALL_STRINGS) {
      if (path.endsWith(".href") || path.endsWith(".id") || path.endsWith(".branch")) continue;
      expect([path, text.length <= 110]).toEqual([path, true]);
      expect([path, text.includes("\n")]).toEqual([path, false]);
    }
  });
});
