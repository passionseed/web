import { render, screen } from "@testing-library/react";

import { DEFAULT_STYLE, type TeamStyleCardData } from "@/lib/hackathon/elemental/team-style";

import { demoStyleCard } from "../demo";
import { CompactTeamLine, TeamLine, teamLineCompactText, teamLineParts } from "../TeamLine";

const base: TeamStyleCardData = {
  key: "tabc",
  boardName: "ไฟป่า",
  solo: false,
  style: DEFAULT_STYLE,
  devices: 0,
  paid: 0,
  rank: null,
  teamsOnBoard: 23,
  editable: true,
  final: false,
  shareHref: null,
};

describe("the team line's text", () => {
  it("asks for a name first", () => {
    expect(teamLineParts({ ...base, boardName: null, devices: 6 })).toEqual(["ตั้งชื่อเพื่อขึ้นกระดาน"]);
  });

  it("says a named team without an approved Story has no rank yet, and how to get one (no devices)", () => {
    expect(teamLineParts(base)).toEqual(["ยังไม่มีอันดับ", "ลงสตอรี่ IG ให้ทีมได้อันดับ และปลดล็อกสี ฟอนต์ เอฟเฟกต์"]);
    expect(teamLineParts({ ...base, devices: 500 })).toEqual(["ยังไม่มีอันดับ", "ลงสตอรี่ IG ให้ทีมได้อันดับ และปลดล็อกสี ฟอนต์ เอฟเฟกต์"]);
  });

  it("gives the rank and the one way to unlock styles, as text (no meter)", () => {
    expect(teamLineParts({ ...base, rank: 5, devices: 31 })).toEqual(["อันดับ 5 จาก 23", "ลงสตอรี่ IG ให้ทีมได้อันดับ และปลดล็อกสี ฟอนต์ เอฟเฟกต์"]);
  });

  it("says a member's Instagram Story unlocked everything, instead of the device tiers", () => {
    expect(teamLineParts({ ...base, rank: 17, devices: 6, storyUnlocked: true })).toEqual(["อันดับ 17 จาก 23", "ปลดล็อกครบแล้ว จากสตอรี่ IG"]);
    expect(teamLineParts({ ...base, boardName: null, devices: 6, storyUnlocked: true })).toEqual(["ตั้งชื่อเพื่อขึ้นกระดาน", "ปลดล็อกครบแล้ว จากสตอรี่ IG"]);
    expect(teamLineParts({ ...base, devices: 0, storyUnlocked: true })).toEqual(["ยังไม่มีอันดับ", "ปลดล็อกครบแล้ว จากสตอรี่ IG"]);
  });

  it("says final after close, and whether names can still change", () => {
    expect(teamLineParts({ ...base, rank: 1, devices: 142, final: true })).toEqual(["ผลสุดท้าย อันดับ 1 จาก 23", "ปิดนับแล้ว custom ชื่อได้ถึงวัน Demo Day"]);
    expect(teamLineParts({ ...base, rank: 1, devices: 142, final: true, editable: false })).toEqual(["ผลสุดท้าย อันดับ 1 จาก 23", "ปิดแก้ไขแล้ว"]);
  });
});

describe("TeamLine", () => {
  it("links to the team editor route and the board, and keeps the pay token out of the board link", () => {
    render(<TeamLine token={"a".repeat(32)} data={{ ...base, rank: 5, devices: 31 }} />);
    expect(screen.getByRole("link", { name: /custom ชื่อทีม/ }).getAttribute("href")).toBe(`/hackathon/join/${"a".repeat(32)}/team`);
    const board = screen.getByRole("link", { name: /กระดาน/ }).getAttribute("href");
    expect(board).toBe("/hackathon/elemental/leaderboard#tabc");
    expect(screen.getByRole("link", { name: /ห้องรอ/ }).getAttribute("href")).toBe("/hackathon/elemental/lobby");
    expect(screen.getByText("ไฟป่า")).toBeTruthy();
  });

  it("offers no edit link once names can't change, and uses the demo's own editor link", () => {
    const { unmount } = render(<TeamLine token="demo" demo data={demoStyleCard("closed", { solo: false })} />);
    expect(screen.queryByRole("link", { name: /custom ชื่อ/ })).toBeNull();
    unmount();
    render(<TeamLine token="demo" demo data={demoStyleCard("fonts", { solo: true })} />);
    expect(screen.getByRole("link", { name: /custom ชื่อ/ }).getAttribute("href")).toBe("/hackathon/join/demo/team?style=fonts&mode=solo");
  });
});

describe("the compact team line (the share page)", () => {
  it("says only the rank, or that the team has none yet", () => {
    expect(teamLineCompactText({ ...base, rank: 5 })).toBe("อันดับ 5 จาก 23");
    expect(teamLineCompactText({ ...base, rank: 1, final: true })).toBe("ผลสุดท้าย อันดับ 1 จาก 23");
    expect(teamLineCompactText(base)).toBe("ยังไม่มีอันดับ");
    expect(teamLineCompactText({ ...base, boardName: null })).toBe("ตั้งชื่อเพื่อขึ้นกระดาน");
  });

  it("drops the progress and the editor link, keeping the board link, by prop or inside CompactTeamLine", () => {
    const data = { ...base, rank: 5, devices: 31 };
    const { unmount } = render(<TeamLine token="t" data={data} compact />);
    expect(screen.queryByRole("link", { name: /custom/ })).toBeNull();
    expect(screen.getByRole("link", { name: /กระดาน/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /ห้องรอ/ })).toBeTruthy();
    expect(screen.getByText("อันดับ 5 จาก 23")).toBeTruthy();
    expect(screen.queryByText(/ปลดล็อก/)).toBeNull();
    unmount();
    render(
      <CompactTeamLine>
        <TeamLine token="t" data={data} />
      </CompactTeamLine>,
    );
    expect(screen.queryByRole("link", { name: /custom/ })).toBeNull();
    expect(screen.queryByText(/ปลดล็อก/)).toBeNull();
  });
});
