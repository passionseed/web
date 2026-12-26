import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Tool, ToolState } from "@/lib/next/types";
import { emptyToolState } from "@/lib/next/world/tools";
import { ToolView } from "../ToolView";
import { UNDO_MS } from "../usePendingFinish";

const NOW = "2027-01-18T12:00";
const board: Tool = { kind: "board", title: "ออเดอร์", big: true, who: ["โต๊ะ 1", "โต๊ะ 2"], what: ["บะหมี่", "ไม่ผัก"] };
const queued: ToolState = { ...emptyToolState(), tickets: [{ id: "t-1", who: "โต๊ะ 2", what: ["บะหมี่"], at: NOW }] };
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

function show(tool: Tool, state: ToolState = emptyToolState()) {
  const onTap = jest.fn();
  const view = render(<ToolView tool={tool} state={state} now={NOW} onTap={onTap} />);
  return { onTap, ...view };
}

afterEach(() => jest.useRealTimers());

describe("what a tap sends", () => {
  it("queues who and what, with a second tap taking one off", () => {
    const { onTap } = show(board);
    click(/โต๊ะ 1/);
    click("บะหมี่");
    click("ไม่ผัก");
    click("ไม่ผัก");
    click(/ใส่คิว/);
    expect(onTap.mock.calls).toEqual([[{ do: "add", who: "โต๊ะ 1", what: ["บะหมี่"] }]]);
  });

  it("counts, ticks and opens", () => {
    const counter = show({ kind: "counter", title: "นับ", big: false, items: ["ไข่"] });
    click("เพิ่ม ไข่");
    expect(counter.onTap).toHaveBeenLastCalledWith({ do: "count", item: "ไข่", by: 1 });
    expect(screen.queryByText(/ปกติ/)).toBeNull();
    counter.unmount();

    const rounds = show({ kind: "rounds", title: "รอบ", big: false, items: ["ล้างหม้อ"] });
    click(/ล้างหม้อ/);
    expect(rounds.onTap).toHaveBeenLastCalledWith({ do: "tick", item: "ล้างหม้อ" });
    rounds.unmount();

    const answers = show({ kind: "answers", title: "ตอบ", big: false, pairs: [{ q: "กี่โมง", a: "บ่ายสอง" }] });
    click("กี่โมง");
    expect(answers.onTap).toHaveBeenLastCalledWith({ do: "open", q: "กี่โมง" });
    expect(screen.getByText("บ่ายสอง")).toBeTruthy();
    click("กลับ");
    expect(screen.queryByText("บ่ายสอง")).toBeNull();
  });
});

describe("done, with a way back", () => {
  it("sends finish only when the time is up", () => {
    jest.useFakeTimers();
    const { onTap } = show(board, queued);
    click("เสร็จ โต๊ะ 2");
    act(() => jest.advanceTimersByTime(UNDO_MS - 1));
    expect(onTap).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onTap.mock.calls).toEqual([[{ do: "finish", ticketId: "t-1" }]]);
  });

  it("sends nothing after undo", () => {
    jest.useFakeTimers();
    const { onTap, unmount } = show(board, queued);
    click("เสร็จ โต๊ะ 2");
    click("ย้อนกลับ");
    act(() => jest.advanceTimersByTime(UNDO_MS * 2));
    unmount();
    expect(onTap).not.toHaveBeenCalled();
  });

  it.each(["pagehide", "leaving the screen"])("isn't lost on %s", (how) => {
    jest.useFakeTimers();
    const { onTap, unmount } = show(board, queued);
    click("เสร็จ โต๊ะ 2");
    if (how === "pagehide") act(() => void window.dispatchEvent(new Event("pagehide")));
    unmount();
    expect(onTap.mock.calls).toEqual([[{ do: "finish", ticketId: "t-1" }]]);
  });
});

describe("the paper version", () => {
  it.each([
    [{ ...board, paper: true }, "ใช้ไปหนึ่งใบ", "วันนี้ใช้ไป 3 ใบ"],
    [{ kind: "answers", title: "ตอบ", big: true, paper: true, pairs: [{ q: "กี่โมง", a: "บ่ายสอง" }] }, "มีคนยืนอ่าน", "วันนี้ 3 คน"],
  ] as [Tool, string, string][])("counts a sheet when the owner says so", (tool, button, line) => {
    const { onTap } = show(tool, { ...emptyToolState(), uses: { "2027-01-18": 3 } });
    expect(screen.getByText(line)).toBeTruthy();
    click(button);
    expect(onTap.mock.calls).toEqual([[{ do: "sheet" }]]);
  });

  it("puts one copy to print straight under the body, and takes it away again", () => {
    const { unmount } = show({ kind: "rounds", title: "ปิดร้าน", big: false, paper: true, items: ["ล้างหม้อ"] });
    expect(document.body.querySelectorAll(":scope > div table")).not.toHaveLength(0);
    expect(screen.getAllByRole("rowheader", { name: "ล้างหม้อ" })).toHaveLength(2);
    unmount();
    expect(document.body.querySelector("table")).toBeNull();
  });
});
