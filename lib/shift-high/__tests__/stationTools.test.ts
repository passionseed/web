import { readFileSync } from "fs";
import path from "path";

import { STATIONS, stationByN } from "@/lib/content/shift-high";
import { STATION_TOOLS, VERIFIED_LINKS } from "@/lib/content/shift-high/station-tools";
import { chatgptUrl, coachPrompt, type CoachTeam } from "@/lib/shift-high/coachPrompt";
import { findEmptySpot, frameSize, frameTitle, frameworkBoxes, frameworkSkeleton } from "@/lib/shift-high/stationTools";

const CONTENT = readFileSync(path.join(process.cwd(), "lib/content/shift-high/station-tools.ts"), "utf8");

describe("station tools content", () => {
  it.each([1, 2, 3, 4])("station %i has a frame whose boxes are its whole checklist", (n) => {
    const station = stationByN(n)!;
    expect(STATION_TOOLS[n]).toBeDefined();
    expect(frameworkBoxes(n).map((b) => b.prompt)).toEqual(station.cleared);
    expect(frameTitle(n)).toContain(station.question);
  });

  it("stations 5 to 12 have no frame yet, so only ถาม AI shows", () => {
    for (const n of [5, 6, 7, 8, 9, 10, 11, 12]) expect(frameworkSkeleton(n)).toEqual([]);
  });

  it("has no em dash", () => {
    expect(CONTENT).not.toMatch(/\u2014/);
  });

  it("links only to verified pages", () => {
    const urls = CONTENT.match(/https?:\/\/[^\s"'`)]+/g) ?? [];
    expect(urls).toEqual([]);
    const hrefs = [...CONTENT.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(VERIFIED_LINKS).toContain(href);
    for (const tool of Object.values(STATION_TOOLS)) {
      for (const link of [...tool!.video, ...tool!.read]) expect(VERIFIED_LINKS).toContain(link.href);
    }
  });
});

describe("frameworkSkeleton", () => {
  it("is one frame holding every other element, with the question as its first words", () => {
    const els = frameworkSkeleton(1) as unknown as { id: string; type: string; text?: string; children?: string[] }[];
    const frame = els.at(-1)!;
    expect(frame.type).toBe("frame");
    expect(frame.children).toEqual(els.slice(0, -1).map((el) => el.id));
    expect(els[0].text).toBe(stationByN(1)!.question);
  });
});

describe("findEmptySpot", () => {
  const size = { width: 400, height: 300 };
  it("uses the centre when it is free", () => {
    expect(findEmptySpot([], size, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });
  it("moves off existing work, staying near", () => {
    const work = { x: -300, y: -300, width: 600, height: 600 };
    const at = findEmptySpot([work], size, { x: 0, y: 0 });
    const box = { x: at.x - 200, y: at.y - 150, width: 400, height: 300 };
    const clear = box.x >= work.x + work.width || box.x + box.width <= work.x || box.y >= work.y + work.height || box.y + box.height <= work.y;
    expect(clear).toBe(true);
    expect(Math.hypot(at.x, at.y)).toBeLessThan(1500);
  });
  it("sizes the frame to fit its columns", () => {
    expect(frameSize(1).width).toBeGreaterThan(1000);
  });
});

describe("coachPrompt", () => {
  const team: CoachTeam = {
    project: "แอปจองโต๊ะอ่านหนังสือ",
    station: 3,
    answers: [{ station: 3, status: "returned", note: "ยังไม่มีคำพูดจากคนใช้จริง", text: "คนอ่านที่ร้านกาแฟ" }],
  };

  it("carries the question, checklist, passed stations, latest answer and a sent-back note", () => {
    const text = coachPrompt(3, team);
    const station = stationByN(3)!;
    expect(text).toContain(station.question);
    for (const line of station.cleared) expect(text).toContain(line);
    expect(text).toContain(team.project!);
    expect(text).toContain(`1 ${stationByN(1)!.name}`);
    expect(text).toContain(`2 ${stationByN(2)!.name}`);
    expect(text).not.toContain(`3 ${station.name} (`);
    expect(text).toContain("ยังไม่มีคำพูดจากคนใช้จริง");
    expect(text).toContain("คนอ่านที่ร้านกาแฟ");
    expect(text).toContain(STATION_TOOLS[3]!.teach);
  });

  it("leaves out a note unless the answer was sent back", () => {
    const text = coachPrompt(3, { ...team, answers: [{ ...team.answers[0], status: "pending" }] });
    expect(text).not.toContain("ยังไม่มีคำพูดจากคนใช้จริง");
  });

  it("works on every station, with no em dash and no name or email fields", () => {
    for (const s of STATIONS) {
      const text = coachPrompt(s.n, team);
      expect(text).toContain(s.question);
      expect(text).not.toMatch(/\u2014/);
      expect(text).not.toMatch(/@|อีเมล|email/i);
    }
    expect(Object.keys(team).sort()).toEqual(["answers", "project", "station"]);
  });

  it("opens ChatGPT with the prompt filled in", () => {
    const text = coachPrompt(1, null);
    expect(chatgptUrl(text)).toBe(`https://chatgpt.com/?q=${encodeURIComponent(text)}`);
  });
});
