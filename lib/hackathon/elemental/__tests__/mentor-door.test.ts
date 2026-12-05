/**
 * @jest-environment node
 */
import { DOOR_COPY, bookingTeamLabel, groupDoor, noTeamNote, noTeamStep } from "../mentor-door";

const M1 = "00000000-0000-4000-8000-0000000000a1";
const M2 = "00000000-0000-4000-8000-0000000000b1";
const M3 = "00000000-0000-4000-8000-0000000000c1";
const at = (bkk: string) => new Date(`${bkk}:00+07:00`).toISOString();

describe("web mentor door", () => {
  test("groups slots by mentor and Bangkok day, owners apart, mentors without slots left out", () => {
    const { owners, others } = groupDoor({
      mentors: [
        { mentorId: M1, name: "Owner", title: "", org: "", element: "fire", owner: true },
        { mentorId: M2, name: "Plain", title: "", org: "", element: null, owner: false },
        { mentorId: M3, name: "Empty", title: "", org: "", element: null, owner: false },
      ],
      slots: [
        { mentorId: M1, slot: at("2026-12-07T14:30"), owner: true },
        { mentorId: M1, slot: at("2026-12-07T14:00"), owner: true },
        { mentorId: M1, slot: at("2026-12-09T09:00"), owner: true },
        { mentorId: M2, slot: at("2026-12-06T00:00"), owner: false },
      ],
    });
    expect(owners.map((m) => m.name)).toEqual(["Owner"]);
    expect(owners[0].days.map((d) => [d.label, d.slots.map((s) => s.time)])).toEqual([
      ["จ. 7 ธ.ค.", ["14:00", "14:30"]],
      ["พ. 9 ธ.ค.", ["09:00"]],
    ]);
    expect(owners[0].days[0].slots[0].key).toBe(`${M1}|${at("2026-12-07T14:00")}`);
    expect(others.map((m) => m.name)).toEqual(["Plain"]);
    expect(others[0].days[0].label).toBe("อา. 6 ธ.ค.");
  });

  test("a paid account with no island team is told the step that is missing", () => {
    expect(noTeamStep({ discordConnected: false, onWebTeam: true })).toBe("no_discord");
    expect(noTeamStep({ discordConnected: false, onWebTeam: false })).toBe("no_discord");
    expect(noTeamStep({ discordConnected: true, onWebTeam: false })).toBe("no_web_team");
    expect(noTeamStep({ discordConnected: true, onWebTeam: true })).toBe("waiting");
    expect(noTeamStep(null)).toBe("unknown");

    expect(noTeamNote("no_discord")).toEqual({ text: DOOR_COPY.noDiscord, home: true });
    expect(noTeamNote("no_web_team")).toEqual({ text: DOOR_COPY.noWebTeam, home: true });
    expect(noTeamNote("waiting")).toEqual({ text: DOOR_COPY.teamOnTheWay, home: false });
    expect(noTeamNote("unknown")).toEqual({ text: DOOR_COPY.noTeam, home: false });
    for (const line of [DOOR_COPY.noDiscord, DOOR_COPY.noWebTeam, DOOR_COPY.teamOnTheWay]) expect(line).not.toMatch(/[\u2014\u2013]/);
  });

  test("the team as a mentor sees it: plot, element, project, never a person", () => {
    expect(bookingTeamLabel({ slot: 7, element: "fire", projectName: "Canteen Map" })).toBe("ทีม 07 · ธาตุไฟ · Canteen Map");
    expect(bookingTeamLabel({ slot: null, element: null, projectName: " " })).toBe("ทีม");
  });

  test("Thai copy: no em dashes, no น้องๆ", () => {
    const lines: string[] = [];
    for (const v of Object.values(DOOR_COPY)) {
      if (typeof v === "string") lines.push(v);
      else if (typeof v === "function") lines.push(String((v as (...a: unknown[]) => string)(2, "A")));
      else lines.push(...Object.values(v as Record<string, string>));
    }
    for (const line of lines) {
      expect(line).not.toMatch(/[—–]/);
      expect(line).not.toContain("น้องๆ");
    }
  });
});
