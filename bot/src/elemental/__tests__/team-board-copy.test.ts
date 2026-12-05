/**
 * @jest-environment node
 */
import { COPY } from "../copy/teams";
import { HANDIN } from "../copy/handin";
import { OPS } from "../copy/teamops";
import { ROOM } from "../copy/teamRoom";
import { TESTER } from "../copy/tester";

/**
 * Students see one word for the team's board ("บอร์ด"), and no /canvas link
 * step while the bot makes and links each team's board (teamBoard.ts). With
 * ELEMENTAL_TEAM_BOARDS=off (canvasLink) the old canvas steps come back.
 */
const team = { slot: 50, element: "water" as const, project: "ทีมทดสอบ", memberIds: ["400000000000000001", "400000000000000002"] };

describe("team board copy", () => {
  test("the welcome points at the pinned team board, with no /canvas link", () => {
    const text = COPY.welcome(team);
    expect(text).toContain("แปลงที่ **50**");
    expect(text).toContain("**ไวท์บอร์ดของทีม**");
    expect(text).toContain("/tester");
    expect(text).toContain("/checkin");
    expect(text).not.toContain("/canvas link");
    expect(text).not.toContain("แคนวาส");
    expect(text.split("\n")).toHaveLength(5);
  });

  test("with team boards off, the welcome keeps the /canvas link step", () => {
    const text = COPY.welcome({ ...team, canvasLink: true });
    expect(text).toContain("สร้างแคนวาสโปรเจกต์");
    expect(text).toContain("/canvas link");
    expect(text).not.toContain("ไวท์บอร์ดของทีม");
  });

  test("an element change keeps the team board; only boards-off asks for a new canvas", () => {
    const notice = OPS.newBoardNotice({ slot: 12, element: "fire", memberIds: team.memberIds });
    expect(notice).toContain("แปลงที่ **12**");
    expect(notice).toContain("บอร์ดของทีมยังเป็นอันเดิม");
    expect(notice).not.toContain("/canvas link");
    expect(OPS.newBoardNotice({ slot: 12, element: "fire", memberIds: team.memberIds, canvasLink: true })).toContain("/canvas link");

    const done = { oldSlot: 50, slot: 12, from: "water" as const, to: "fire" as const };
    expect(OPS.elementChanged(done)).toContain("บอทจะเชื่อมให้ใหม่เอง");
    expect(OPS.elementChanged({ ...done, canvasLink: true })).toContain("ทีมต้องลิงก์แคนวาสใหม่");
  });

  test("the panel names no command, and /tester and /handin lines say บอร์ด", () => {
    expect(ROOM.panel(false)).not.toContain("/handin");
    for (const line of [TESTER.canvasPending, TESTER.canvasWritten, HANDIN.canvasPending, HANDIN.canvasWritten]) {
      expect(line.startsWith("บอร์ด: ")).toBe(true);
      expect(line).not.toContain("แคนวาส");
    }
  });
});
