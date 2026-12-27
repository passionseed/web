/**
 * @jest-environment node
 */
import { DOOR_COPY, TOPIC_MAX, bookingTeamLabel, cleanTopic, groupDoor, mentorCallName, mentorSubLine, mentorBusy, mentorLinks, noTeamNote, noTeamStep } from "../mentor-door";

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

  test("the gallery keeps a mentor with nothing open when asked, and counts open slots", () => {
    const door = {
      mentors: [
        { mentorId: M1, name: "Open", title: "", org: "", element: null, owner: false },
        { mentorId: M2, name: "Taken", title: "", org: "", element: null, owner: false },
      ],
      slots: [
        { mentorId: M1, slot: at("2026-12-07T14:00"), owner: false },
        { mentorId: M1, slot: at("2026-12-07T14:30"), owner: false },
      ],
    };
    expect(groupDoor(door).others.map((m) => [m.name, m.open])).toEqual([["Open", 2]]);
    expect(groupDoor(door, { keepEmpty: true }).others.map((m) => [m.name, m.open])).toEqual([
      ["Open", 2],
      ["Taken", 0],
    ]);
  });

  test("a mentor is busy when teams hold more than half of their time, full when all of it", () => {
    expect(mentorBusy(8, 0)).toBeNull();
    expect(mentorBusy(8, 3)).toBeNull();
    expect(mentorBusy(4, 4)).toBeNull();
    expect(mentorBusy(3, 4)).toBe("busy");
    expect(mentorBusy(0, 5)).toBe("full");
    expect(mentorBusy(0, 0)).toBeNull();
  });

  test("profile links are https only", () => {
    expect(
      mentorLinks({ instagram_url: " https://instagram.com/someone ", linkedin_url: "javascript:alert(1)", website_url: "http://plain.example" })
    ).toEqual([{ kind: "instagram", url: "https://instagram.com/someone" }]);
    expect(mentorLinks({ instagram_url: null, linkedin_url: "someone", website_url: "https://a b.example" })).toEqual([]);
    expect(mentorLinks({ website_url: "https://example.org/me" })).toEqual([{ kind: "website", url: "https://example.org/me" }]);
  });

  test("the team as a mentor sees it: plot, element, project, never a person", () => {
    expect(bookingTeamLabel({ slot: 7, element: "fire", projectName: "Canteen Map" })).toBe("ทีม 07 · ธาตุไฟ · Canteen Map");
    expect(bookingTeamLabel({ slot: null, element: null, projectName: " " })).toBe("ทีม");
  });

  test("a topic is trimmed, closed up and cut to the limit; nothing typed is null", () => {
    expect(cleanTopic("  ติดเรื่อง  pricing \r\n\n\n\n ขอความเห็น  ")).toBe("ติดเรื่อง pricing\n\nขอความเห็น");
    expect(cleanTopic(" \n\t ")).toBeNull();
    expect(cleanTopic(undefined)).toBeNull();
    expect(cleanTopic({ text: "x" })).toBeNull();
    expect(Array.from(cleanTopic("ก".repeat(TOPIC_MAX + 50)) ?? "")).toHaveLength(TOPIC_MAX);
  });

  test("a nickname leads and the full name moves under it; without one the full name leads", () => {
    const m = { name: "Somchai Jaidee", title: "UX", org: "Chula" };
    expect(mentorCallName(m)).toBe("Somchai Jaidee");
    expect(mentorSubLine(m)).toBe("UX · Chula");
    expect(mentorCallName({ ...m, nickname: " ต้น " })).toBe("ต้น");
    expect(mentorSubLine({ ...m, nickname: "ต้น" })).toBe("Somchai Jaidee · UX · Chula");
    expect(mentorSubLine({ ...m, nickname: "Somchai Jaidee" })).toBe("UX · Chula");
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

describe("unanswered talks", () => {
  it("are cancelled 20 minutes before the start, and the ticket says when", () => {
    const { answerDeadline, DOOR_COPY, AUTO_CANCEL_REASON } = jest.requireActual("../mentor-door");
    expect(answerDeadline("2026-12-07T07:00:00.000Z")).toBe("2026-12-07T06:40:00.000Z");
    expect(DOOR_COPY.ticketAutoCancel("13:40")).toContain("13:40");
    expect(AUTO_CANCEL_REASON).toContain("20");
  });
});
