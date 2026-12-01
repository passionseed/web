import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import type { MyTree } from "@/lib/supabase/shift-quests/types";

import { DAILY_LINE } from "../daily/copy";
import { DailyLineSheet } from "../daily/DailyLineSheet";
import { dailyLine } from "../daily/dailyLine";

jest.mock("@/app/shift/island/daily-actions", () => ({ writeDailyLine: jest.fn() }));
jest.mock("@/app/shift/island/tree-actions", () => ({ pickGift: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock("../IslandSheet", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    IslandSheet: ({ open, title, description, children }: { open: boolean; title: string; description?: string; children: unknown }) =>
      open ? createElement("div", { role: "dialog", "aria-label": title }, description ?? null, children as never) : null,
  };
});
jest.mock("../tree/TreeCanvas", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return { TreeCanvas: () => createElement("div", { "data-testid": "tree-canvas" }) };
});

const INSTANCE = "11111111-1111-4111-8111-000000000002";
const TREE: MyTree = {
  seed: "oak",
  equipped: { shape: "shape:round", leaf: "leaf:forest", bark: "bark:oak", bloom: "bloom:cream" },
  owned: ["shape:round", "leaf:forest", "bark:oak", "bloom:cream"],
  gifts: [],
  roots: { count: 0, recent: 0 },
  stage: 2,
  ambition: null,
} as MyTree;
const GIFT = { id: "g1", options: ["leaf:mint", "leaf:gold", "leaf:dusk"] };

describe("dailyLine", () => {
  it("saves a chip alone as a whole sentence long enough to be the day's line", () => {
    for (const chip of ["notStarted", "done", "stuck"] as const) {
      const check = dailyLine(chip, "");
      expect(check).toEqual({ ok: true, line: DAILY_LINE.saved[chip] });
      expect(Array.from(DAILY_LINE.saved[chip]).length).toBeGreaterThanOrEqual(10);
    }
  });

  it("puts the student's words after the chip, tidied to one line", () => {
    expect(dailyLine("stuck", "  หาคนสัมภาษณ์\n ไม่ได้ ")).toEqual({ ok: true, line: `${DAILY_LINE.saved.stuck}: หาคนสัมภาษณ์ ไม่ได้` });
  });

  it("takes words alone when they are long enough, and refuses short ones or too many", () => {
    expect(dailyLine(null, "คุยกับลูกค้า 2 คนแล้ว")).toEqual({ ok: true, line: "คุยกับลูกค้า 2 คนแล้ว" });
    expect(dailyLine(null, "สั้น")).toEqual({ ok: false, reason: "short" });
    expect(dailyLine(null, "")).toEqual({ ok: false, reason: "short" });
    expect(dailyLine("done", "ก".repeat(1000))).toEqual({ ok: false, reason: "long" });
  });

  it("never uses an em dash", () => {
    expect(JSON.stringify(DAILY_LINE)).not.toContain("—");
  });
});

describe("DailyLineSheet", () => {
  it("saves one tap on a chip under the day's quest", async () => {
    const save = jest.fn(async () => ({ ok: true as const, data: { gift: null, tree: null } }));
    render(<DailyLineSheet open onClose={jest.fn()} instanceId={INSTANCE} lineToday={false} save={save} />);
    const sheet = screen.getByRole("dialog", { name: DAILY_LINE.title });
    fireEvent.click(within(sheet).getByLabelText(DAILY_LINE.chips.done));
    fireEvent.click(within(sheet).getByRole("button", { name: DAILY_LINE.save }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ learned: DAILY_LINE.saved.done, instanceId: INSTANCE }));
    expect(await within(sheet).findByRole("status")).toHaveTextContent(DAILY_LINE.done);
  });

  it("asks for a chip or more words instead of saving a short line", () => {
    const save = jest.fn();
    render(<DailyLineSheet open onClose={jest.fn()} instanceId={null} lineToday={false} save={save} />);
    fireEvent.click(screen.getByRole("button", { name: DAILY_LINE.save }));
    expect(screen.getByRole("alert")).toHaveTextContent(DAILY_LINE.needMore);
    expect(save).not.toHaveBeenCalled();
  });

  it("shows the team's gift for the day right after the first line", async () => {
    const save = jest.fn(async () => ({ ok: true as const, data: { gift: GIFT, tree: TREE } }));
    render(<DailyLineSheet open onClose={jest.fn()} instanceId={null} lineToday={false} save={save} pickGift={jest.fn()} />);
    fireEvent.click(screen.getByLabelText(DAILY_LINE.chips.notStarted));
    fireEvent.click(screen.getByRole("button", { name: DAILY_LINE.save }));
    expect(await screen.findByRole("heading", { name: DAILY_LINE.giftHeading })).toBeInTheDocument();
  });

  it("says more lines are welcome when today's is already in", () => {
    render(<DailyLineSheet open onClose={jest.fn()} instanceId={null} lineToday save={jest.fn()} />);
    expect(screen.getByRole("dialog")).toHaveTextContent(DAILY_LINE.again);
  });

  it("shows a failed save and keeps the form", async () => {
    const save = jest.fn(async () => ({ ok: false as const, code: "unknown", error: "บันทึกไม่สำเร็จ" }));
    render(<DailyLineSheet open onClose={jest.fn()} instanceId={null} lineToday={false} save={save} />);
    fireEvent.click(screen.getByLabelText(DAILY_LINE.chips.stuck));
    fireEvent.click(screen.getByRole("button", { name: DAILY_LINE.save }));
    expect(await screen.findByRole("alert")).toHaveTextContent("บันทึกไม่สำเร็จ");
    expect(screen.getByRole("button", { name: DAILY_LINE.save })).toBeInTheDocument();
  });
});
