import type { Tool, ToolState } from "@/lib/next/types";
import { emptyToolState } from "@/lib/next/world/tools";
import { asKind, checkLine, moveUp } from "../editor-logic";
import { sharedWord, slipLayout } from "../paper-logic";
import { finishedOn, splitLabel, toggle, tryTap, usualCount, waitingTickets } from "../logic";

const NOW = "2027-01-18T12:00";
const board: Tool = { kind: "board", title: "ออเดอร์", big: true, who: ["โต๊ะ 1"], what: ["บะหมี่"] };

describe("the usual count", () => {
  const counts = { "2027-01-15": { ไข่: 10 }, "2027-01-16": { ไข่: 13, น้ำ: 4 }, "2027-01-18": { ไข่: 99 } };
  it("averages earlier days only", () => {
    expect(usualCount(counts, "ไข่", "2027-01-18")).toBe(12);
  });
  it("says nothing with fewer than two counted days", () => {
    expect(usualCount(counts, "น้ำ", "2027-01-18")).toBeUndefined();
    expect(usualCount(counts, "constructor", "2027-01-18")).toBeUndefined();
  });
});

describe("a throwaway copy", () => {
  it("adds and finishes like the real thing, without touching the original", () => {
    const start = emptyToolState();
    const added = tryTap(board, start, { do: "add", who: "โต๊ะ 1", what: ["บะหมี่"] }, NOW).state;
    const twice = tryTap(board, added, { do: "add", who: "โต๊ะ 1", what: ["บะหมี่"] }, NOW).state;
    expect(start.tickets).toHaveLength(0);
    expect(new Set(twice.tickets.map((ticket) => ticket.id)).size).toBe(2);
    const done = tryTap(board, twice, { do: "finish", ticketId: twice.tickets[0].id }, NOW).state;
    expect(waitingTickets(done)).toHaveLength(1);
    expect(finishedOn(done, NOW)).toBe(1);
    expect(finishedOn(done, "2027-01-19T08:00")).toBe(0);
  });
  it("says why a tap can't be done and changes nothing", () => {
    const state: ToolState = emptyToolState();
    const result = tryTap(board, state, { do: "add", who: "โต๊ะ 1", what: [] }, NOW);
    expect(result.why).toBeTruthy();
    expect(result.state).toBe(state);
  });
});

describe("small things", () => {
  it("pulls the number out of a label", () => {
    expect(splitLabel("โต๊ะ 12")).toEqual({ word: "โต๊ะ", number: "12" });
    expect(splitLabel("หลังร้าน")).toEqual({ word: "หลังร้าน" });
  });
  it("picks, unpicks and stops at eight", () => {
    expect(toggle(["ก"], "ก")).toEqual([]);
    const eight = Array.from({ length: 8 }, (_, index) => String(index));
    expect(toggle(eight, "ข")).toEqual(eight);
  });
  it("keeps links, phone numbers and repeats out of the editor", () => {
    expect(checkLine("081-234-5678", 24).why).toBeTruthy();
    expect(checkLine("www.shop.com", 24).text).toBe("");
    expect(checkLine("ไข่", 24, ["ไข่"]).why).toBeTruthy();
    expect(checkLine("  ไข่  ดาว ", 24)).toEqual({ text: "ไข่ ดาว", why: null });
  });
  it("moves a line up and keeps the name when the kind changes", () => {
    expect(moveUp([1, 2, 3], 2)).toEqual([1, 3, 2]);
    expect(moveUp([1, 2], 0)).toEqual([1, 2]);
    expect(asKind(board, "counter")).toMatchObject({ kind: "counter", title: "ออเดอร์", big: true });
  });
});

describe("paper", () => {
  const paper = { ...board, paper: true } as Extract<Tool, { kind: "board" }>;
  it("counts a sheet on a throwaway copy, and only for paper", () => {
    expect(tryTap(paper, emptyToolState(), { do: "sheet" }, NOW).state.uses).toEqual({ "2027-01-18": 1 });
    expect(tryTap(board, emptyToolState(), { do: "sheet" }, NOW).state.uses).toEqual({});
  });
  it("fits fewer slips with big type or long lists", () => {
    const usual = { ...paper, who: ["โต๊ะ 1", "โต๊ะ 2"], what: ["เส้นเล็ก", "เส้นใหญ่", "บะหมี่", "เกาเหลา", "ไม่ผัก", "พิเศษ"] };
    expect(slipLayout({ ...usual, big: false })).toEqual({ count: 3, type: 4 });
    expect(slipLayout(usual)).toEqual({ count: 2, type: 5 });
    const long = Array(12).fill("เส้นใหญ่น้ำตกพิเศษไม่ผัก");
    expect(slipLayout({ ...usual, what: long })).toEqual({ count: 1, type: 5 });
    // Too much even for one slip: the letters step down so it still fits the page.
    expect(slipLayout({ ...usual, who: Array(12).fill("หน้าร้าน"), what: long })).toEqual({ count: 1, type: 4 });
  });
  it("writes a shared word once", () => {
    expect(sharedWord(["โต๊ะ 1", "โต๊ะ 2"])).toBe("โต๊ะ");
    expect(sharedWord(["โต๊ะ 1", "หน้าร้าน"])).toBeUndefined();
  });
  it("stays paper when the kind changes", () => {
    expect(asKind(paper, "rounds")).toMatchObject({ paper: true });
  });
});
