/**
 * @jest-environment node
 */
// The leaderboard's top three by team name (founder decision 2026-12-05), and
// the side margin that keeps everything clear of Discord's two-image crop.
import { BOARD_HEIGHT, SIDE_MATTE, boardName, drawBoard, fitText, wrapText, type BoardProps } from "../board";
import { SCHEDULE } from "../copy/schedule";
import { CARD_BOARD_WIDTH } from "../features/schedule";

/** One unit per grapheme-ish code point: enough to test where cuts fall. */
const byLength = (t: string) => [...t].length;

describe("boardName", () => {
  test("keeps Thai and Latin, collapses spaces, drops what the font cannot draw", () => {
    expect(boardName("  เพื่อน   ติวสอบ\nTCAS  ")).toBe("เพื่อน ติวสอบ TCAS");
    expect(boardName("ฟาร์มเห็ด 🍄 Smart")).toBe("ฟาร์มเห็ด Smart");
    expect(boardName("Café – Ñandú")).toBe("Café – Ñandú");
  });

  test("never a mention or a Discord-id-like digit run; empty when nothing drawable is left", () => {
    expect(boardName("Team <@123456789012345678> rocks")).toBe("Team rocks");
    expect(boardName("id 123456789012345678")).toBe("id");
    expect(boardName("🔥🔥")).toBe("");
    expect(boardName(null)).toBe("");
    expect(boardName(undefined)).toBe("");
  });
});

describe("fitText", () => {
  test("a name that fits is unchanged", () => {
    expect(fitText("ปลูกผัก", 20, byLength)).toBe("ปลูกผัก");
  });

  test("cuts between graphemes: a Thai consonant keeps its vowel and tone marks", () => {
    const g = new Intl.Segmenter("th", { granularity: "grapheme" });
    const byGrapheme = (t: string) => [...g.segment(t)].length;
    // ผู้ | สู | ง | อ | า | ยุ: a cut by code points could leave ผู without its tone mark.
    expect(fitText("ผู้สูงอายุ", 6, byGrapheme)).toBe("ผู้สูงอายุ");
    expect(fitText("ผู้สูงอายุ", 5, byGrapheme)).toBe("ผู้สูงอ…");
    expect(fitText("ผู้สูง", 2, byGrapheme)).toBe("ผู้…");
  });

  test("never strands a leading vowel (เ แ โ ใ ไ) before the ellipsis", () => {
    expect(fitText("ทีมเกษตร", 5, byLength)).toBe("ทีม…");
  });
});

describe("wrapText", () => {
  test("one line when it fits; two lines broken between words; the rest cut", () => {
    expect(wrapText("Campus", 10, byLength, 2)).toEqual(["Campus"]);
    expect(wrapText("Campus Lost and Found", 12, byLength, 2)).toEqual(["Campus Lost", "and Found"]);
    expect(wrapText("Campus Lost and Found Matching Service", 12, byLength, 2)).toEqual(["Campus Lost", "and Found M…"]);
  });

  test("Thai breaks between dictionary words, not inside one", () => {
    const [first] = wrapText("แอปช่วยผู้สูงอายุจำวันนัดหมอ", 16, byLength, 2);
    expect(["แอปช่วยผู้สูงอายุ", "แอปช่วยผู้สูง", "แอปช่วย"]).toContain(first);
  });
});

describe("drawBoard", () => {
  const base: BoardProps = {
    labels: SCHEDULE.board,
    helped: 1234,
    helpedToday: 56,
    checkedIn: 27,
    teamsTotal: 130,
    levels: { water: 120, earth: 80, air: 45, fire: 300, aether: 12 },
    teams: { water: 26, earth: 26, air: 26, fire: 26, aether: 26 },
    plots: [
      { slot: 18, element: "water", counted: 42, name: "แอปช่วยผู้สูงอายุจำวันนัดหมอและกินยาให้ตรงเวลาทุกวัน" },
      { slot: 7, element: "fire", counted: 37, name: "Campus Lost and Found Matching Service" },
      { slot: 103, element: "aether", counted: 9, name: "" },
    ],
  };

  test("names, long ones included, change only the top boxes, never the frame or a neighbour's box edge", () => {
    const named = drawBoard(base, CARD_BOARD_WIDTH);
    const numbered = drawBoard({ ...base, plots: base.plots.map((p) => ({ ...p, name: "" })) }, CARD_BOARD_WIDTH);
    expect(named.width).toBe(CARD_BOARD_WIDTH);
    expect(named.height).toBe(BOARD_HEIGHT);
    const changedRows = new Set<number>();
    for (let k = 0; k < named.px.length; k++) if (named.px[k] !== numbered.px[k]) changedRows.add(Math.floor(k / named.width));
    expect(changedRows.size).toBeGreaterThan(0);
    // Only the band of the top boxes (the bottom 30% of the panel) differs.
    expect(Math.min(...changedRows)).toBeGreaterThan(BOARD_HEIGHT * 0.7);
  });

  test("a 6% band at each side is the same whatever the numbers and names: a ~5% crop loses nothing", () => {
    const busy = drawBoard(base, CARD_BOARD_WIDTH);
    const empty = drawBoard({ ...base, helped: 0, helpedToday: 0, checkedIn: 0, teamsTotal: 0, levels: {}, teams: {}, plots: [] }, CARD_BOARD_WIDTH);
    // Text and digits start at SIDE_MATTE + 16 (frame) + 24 (padding), about 7%; the leader's highlight 8 px earlier.
    const band = Math.floor(CARD_BOARD_WIDTH * 0.06);
    expect(SIDE_MATTE + 16 + 24 - 8).toBeGreaterThanOrEqual(band);
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      for (const x of [...Array(band).keys(), ...Array.from({ length: band }, (_, i) => CARD_BOARD_WIDTH - 1 - i)]) {
        const k = y * CARD_BOARD_WIDTH + x;
        if (busy.px[k] !== empty.px[k]) throw new Error(`content at x=${x}, y=${y}`);
      }
    }
  });
});
