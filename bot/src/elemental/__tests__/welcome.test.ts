/**
 * @jest-environment node
 */
import { ELEMENTAL } from "../../../../components/hackathon/poster/elemental/facts";
import { EVENT_DEFAULTS } from "../../../../scripts/elemental/seed";
import { WELCOME, WELCOME_FACTS, WELCOME_HEADING, thaiWeekdayDate } from "../copy/welcome";

const ASK = "400000000000000011";
const STAGE = "400000000000000012";
const CAMPFIRE = "400000000000000013";

describe("the #start-here welcome", () => {
  test("its dates are facts.ts's (and the campfire call is seed.ts's)", () => {
    expect(WELCOME_FACTS.teamElementLocksAt).toBe(ELEMENTAL.teamElementLocksAt);
    const opening = ELEMENTAL.schedule.filter((s) => s.kind === "open");
    expect(opening).toHaveLength(1);
    expect(WELCOME_FACTS.opening).toEqual({ date: opening[0].date, time: opening[0].time });
    expect(WELCOME_FACTS.opening).toEqual({ date: EVENT_DEFAULTS.openingDay, time: EVENT_DEFAULTS.openingAt });
    expect(WELCOME_FACTS.callAt).toBe(EVENT_DEFAULTS.callAt);
  });

  test("Thai weekday and short month", () => {
    expect(thaiWeekdayDate("2026-12-04")).toBe("ศุกร์ 4 ธ.ค.");
    expect(thaiWeekdayDate("2026-12-10")).toBe("พฤหัสบดี 10 ธ.ค.");
    expect(thaiWeekdayDate("2027-01-03")).toBe("อาทิตย์ 3 ม.ค.");
  });

  test("renders exactly the approved text, with the rooms as channel links", () => {
    expect(WELCOME.post({ ask: ASK, stage: STAGE, campfire: CAMPFIRE })).toBe(
      [
        "# ยินดีต้อนรับสู่ Elemental Hackathon 2026 🌱",
        "ห้องของกิจกรรมจะเปิดให้เห็นหลังเชื่อม Discord กับที่นั่งของคุณ",
        "",
        "**1. เชื่อม Discord**",
        'เปิดหน้าที่นั่งของคุณบน passionseed.org (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วกดปุ่ม "เข้า Discord ด้วยบัญชีของเรา" ไม่ต้องพิมพ์รหัส',
        "",
        "**2. ธาตุมาจากทีมของคุณ**",
        `ทีมเลือกธาตุบนหน้าทีมใน passionseed.org เปลี่ยนได้ถึงพฤหัสบดี 10 ธ.ค. 18:00 ยังไม่มีทีม ถามได้ที่ <#${ASK}>`,
        "",
        `**3. เปิดงานศุกร์ 4 ธ.ค. 19:00 ที่ <#${STAGE}>**`,
        `หลังจากนั้นเจอกันทุกคืนที่ <#${CAMPFIRE}> 19:55`,
        "",
        "## คุยกันในห้องกลุ่มเท่านั้น",
        "ทีมงาน พี่เลี้ยง และกรรมการ คุยกับคุณในห้องกลุ่มเท่านั้น และจะไม่ทัก DM หาคุณ ถ้ามีใครทัก DM มา หรือมีเรื่องที่ไม่สบายใจ พิมพ์ `/report` ในห้องไหนก็ได้ มีแค่ทีมงานดูแลความปลอดภัยที่เห็น",
      ].join("\n"),
    );
  });

  test("a room that is missing is written as its plain name", () => {
    const text = WELCOME.post({ ask: null, stage: null, campfire: null });
    expect(text).toContain("ถามได้ที่ ถามทีมงาน");
    expect(text).toContain("19:00 ที่ เวที**");
    expect(text).toContain("ทุกคืนที่ 🔥 campfire 19:55");
    expect(text).not.toContain("<#");
  });

  test("starts with the heading /el welcome looks for, fits one message, no em dash, no mention of anyone", () => {
    for (const rooms of [{ ask: ASK, stage: STAGE, campfire: CAMPFIRE }, { ask: null, stage: null, campfire: null }]) {
      const text = WELCOME.post(rooms);
      expect(text.startsWith(WELCOME_HEADING)).toBe(true);
      expect(text.length).toBeLessThan(2000);
      expect(text).not.toMatch(/[—–]/);
      expect(text).not.toMatch(/<@|@everyone|@here/);
      // No /join code any more: students connect on their seat page.
      expect(text).not.toContain("/join");
    }
    for (const line of [WELCOME.description, WELCOME.noChannel, WELCOME.edited(ASK), WELCOME.posted(ASK), WELCOME.missingRooms(["เวที"])]) {
      expect(line).not.toMatch(/[—–]/);
    }
    expect(WELCOME.description.length).toBeLessThanOrEqual(100);
  });
});
