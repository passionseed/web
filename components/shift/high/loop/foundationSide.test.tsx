/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";

import { FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { PLAN_ASK, RESULT_ASK } from "@/lib/content/shift-high/stop-guide";
import { STOPS_COPY } from "@/lib/content/shift-high/stops";
import { EMPTY_BLOCK, foundation } from "@/lib/shift-high/foundation";
import { weakPoint } from "@/lib/shift-high/loop";
import { SAMPLE_BOARD, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

import { changesBlock, draftOf, lacksEvidence } from "./BlockFields";
import { BookTalk } from "./BookTalk";
import { FoundationCheck } from "./FoundationCheck";
import { LOOP_KEY, LoopProvider } from "./LoopProvider";
import { resultLine, RiskiestBlock } from "./RiskiestBlock";
import { SendWork } from "./SendWork";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/shift-high/loop" }));

const [teamA] = SAMPLE_TEAMS;

beforeEach(() => window.sessionStorage.clear());

describe("loop team side", () => {
  it("needs evidence above a guess and keeps a verdict when nothing changes", () => {
    expect(lacksEvidence({ level: "heard", text: "  ", item: "" })).toBe(true);
    expect(lacksEvidence({ level: "guess", text: "", item: "" })).toBe(false);
    expect(lacksEvidence({ level: "seen", text: "", item: "people" })).toBe(false);
    expect(changesBlock(teamA.foundation.who, draftOf(teamA.foundation.who), SAMPLE_BOARD)).toBe(false);
    expect(changesBlock(EMPTY_BLOCK, draftOf(EMPTY_BLOCK), SAMPLE_BOARD)).toBe(false);
  });

  it("traces back after a poor reaction, otherwise shows the riskiest block", () => {
    expect(weakPoint(teamA).block.id).toBe("who");
    expect(weakPoint(teamA).path?.map((b) => b.id)).toEqual(["used", "works", "promise", "today", "problem", "who"]);
    expect(weakPoint({ ...teamA, sends: [], foundation: foundation() }).path).toBeNull();
    render(<RiskiestBlock team={teamA} />);
    expect(screen.getByText("เรื่องที่กำลังเช็ก")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/shift-high/loop/foundation?block=who");
  });

  it("never says someone did not want it when they only could not finish", () => {
    const stuck = { ...teamA, sends: [...teamA.sends.slice(0, -1), { ...teamA.sends.at(-1)!, reaction: "cant" as const, happened: "เพื่อนหาปุ่มไม่เจอ" }] };
    expect(resultLine(stuck)).toBe("คนลองแล้ว ทำไม่จบ หรือหาไม่เจอ: เพื่อนหาปุ่มไม่เจอ");
    expect(weakPoint({ ...stuck, focus: null }).block.id).toBe("works");
    expect(weakPoint(stuck).path).toBeNull();
    expect(JSON.stringify(FOUNDATION_COPY)).not.toContain("ไม่อยากใช้");
  });

  it("makes the small test the one thing, unless the team is already on that block", () => {
    const { unmount } = render(
      <LoopProvider>
        <FoundationCheck open={null} />
      </LoopProvider>,
    );
    expect(screen.queryByRole("button", { name: "ทีมจะทำข้อนี้ก่อน" })).toBeNull();
    unmount();

    const teams = SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...team, focus: null } : team));
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ teams, minutes: 0 }));
    render(
      <LoopProvider>
        <FoundationCheck open="who" />
      </LoopProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "ทีมจะทำข้อนี้ก่อน" }));
    expect(screen.getByRole("status")).toBeTruthy();
  });

  const form = () =>
    render(
      <LoopProvider>
        <SendWork />
      </LoopProvider>,
    );
  const next = () => fireEvent.click(screen.getByRole("button", { name: "ดูก่อนส่ง" }));

  /** The team's own stop, 6, where there is something to try. */
  const atStop6 = () => {
    const teams = SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...team, focus: null } : team));
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ teams }));
    form();
  };

  it("shows everything that is missing at once, each beside its field", () => {
    atStop6();
    next();
    expect(screen.getByRole("alert").textContent).toBe("ยังขาด 3 ข้อ");
    expect(document.querySelectorAll("[data-missing]")).toHaveLength(3);
    fireEvent.click(screen.getByLabelText("เฉยๆ"));
    // One question about the try, not two.
    expect(screen.getByLabelText(new RegExp(`^${RESULT_ASK}`))).toBeTruthy();
    expect(screen.queryByLabelText(new RegExp(`^${STOPS_COPY.note.ask}`))).toBeNull();
  });

  it("asks for a plan, not for what people did, when nobody has tried it", () => {
    atStop6();
    fireEvent.click(screen.getByLabelText("ยังไม่มีใครลอง"));
    expect(screen.getByLabelText(PLAN_ASK)).toBeTruthy();
    expect(screen.queryByLabelText(/^ตอนแรกคิดว่าอะไร/)).toBeNull();
    next();
    expect(screen.getByText("เขียนสั้นๆ ว่าลองอะไร กับใคร วันไหน")).toBeTruthy();
  });

  it("does not ask who tried it at a stop with nothing to try", () => {
    form();
    expect(screen.queryByLabelText("ยังไม่มีใครลอง")).toBeNull();
  });

  it("keeps what was typed after a reload, and shows it once more before sending", () => {
    const { unmount } = form();
    fireEvent.click(screen.getByLabelText("ทำแล้ว"));
    fireEvent.click(screen.getByLabelText("โน้ตจากการนั่งดู 5 คน"));
    fireEvent.change(screen.getByLabelText(/^งานนี้ทำให้ใคร/), { target: { value: "ช่วยหาคนมาลองหน่อย" } });
    fireEvent.change(screen.getByLabelText(/^ตอนแรกคิดว่าอะไร/), { target: { value: "ยังคิดเหมือนเดิม" } });
    unmount();
    form();
    next();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("ช่วยหาคนมาลองหน่อย")).toBeTruthy();
    expect(screen.getByText("ไม่ได้ขออะไร")).toBeTruthy();
    // What the mentor sees, not a count of it: the note itself, the evidence and whether the last thing was done.
    expect(screen.getAllByText("โน้ตจากการนั่งดู 5 คน").length).toBeGreaterThan(0);
    expect(screen.getByText("สิ่งที่ตกลงกันไว้: ทำแล้ว")).toBeTruthy();
    expect(screen.getByText("คุยกับนักเรียน ม.ปลาย 5 คน ทุกคนบอกว่าอ่านไม่ทัน")).toBeTruthy();
    expect(screen.getByRole("button", { name: "ส่งเลย" })).toBeTruthy();
  });

  it("says a booked talk still stands, with a way back, and does not offer the same time again", () => {
    const talk = { at: "2027-01-22T19:00:00+07:00", kind: "evening" as const, mentorId: "big" };
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ teams: SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...teamA, talk } : team)) }));
    render(
      <LoopProvider>
        <BookTalk />
      </LoopProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("นัดเดิมยังอยู่");
    expect(screen.getByRole("link", { name: "กลับหน้าทีม" }).getAttribute("href")).toBe("/shift-high/loop");
    expect(screen.queryByRole("button", { name: /22 ม\.ค\./ })).toBeNull();
  });
});
