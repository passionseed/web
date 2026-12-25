/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";

import { FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { PLAN_ASK, RESULT_ASK } from "@/lib/content/shift-high/stop-guide";
import { STOPS_COPY } from "@/lib/content/shift-high/stops";
import { EMPTY_BLOCK, foundation } from "@/lib/shift-high/foundation";
import { type LoopTeam, sendWork, weakPoint } from "@/lib/shift-high/loop";
import { SAMPLE_BOARDS, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

import { changesBlock, draftOf, lacksEvidence } from "./BlockFields";
import { BookTalk } from "./BookTalk";
import { FoundationCheck } from "./FoundationCheck";
import { LOOP_KEY, LoopProvider } from "./LoopProvider";
import { resultLine, RiskiestBlock } from "./RiskiestBlock";
import { SendWork } from "./SendWork";
import { StopLesson } from "./StopLesson";
import { TeamHome } from "./TeamHome";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/shift-high/loop" }));

const SAMPLE_BOARD = SAMPLE_BOARDS.a;
const [first] = SAMPLE_TEAMS;
/** People shrugged at stop 5, and a mentor sent the team back to who it is for. */
const teamA: LoopTeam = {
  ...sendWork({ ...first, focus: null }, { work: [], board: [], changed: "x", help: null, answer: null, reaction: "lukewarm", happened: "เฉยๆ", forWho: "x", done: "yes", plan: null, proof: "วันจันทร์" }, "2027-01-21T10:00:00+07:00"),
  notes: [{ stop: 5, at: "2027-01-21T11:00:00+07:00", mentor: "พี่", saw: "a", unseen: "b", question: "c", oneThing: "d", when: "e", block: "who", seen: null }],
  focus: { text: "คุยเพิ่ม 2 คน", when: null, by: "note", block: "who" },
  foundation: { ...first.foundation, who: { ...first.foundation.who, verdict: { kind: "questioned", why: "กว้างไป", mentor: "พี่", at: "2027-01-21T11:00:00+07:00" } } },
};
const teams = SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? teamA : team));

beforeEach(() => window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ teams })));

describe("loop team side", () => {
  it("needs evidence above a guess and keeps a verdict when nothing changes", () => {
    expect(lacksEvidence({ level: "heard", text: "  ", item: "" })).toBe(true);
    expect(lacksEvidence({ level: "guess", text: "", item: "" })).toBe(false);
    expect(lacksEvidence({ level: "seen", text: "", item: "time" })).toBe(false);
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

    const free = SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...teamA, focus: null } : team));
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ teams: free }));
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
    const teams = SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...teamA, focus: null } : team));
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
    expect(screen.queryByLabelText(/^ก่อนไปเดาว่าอะไร/)).toBeNull();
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
    fireEvent.click(screen.getByLabelText("ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง"));
    fireEvent.change(screen.getByLabelText(/^งานนี้ทำให้ใคร/), { target: { value: "ช่วยหาคนมาลองหน่อย" } });
    fireEvent.change(screen.getByLabelText(/^ก่อนไปเดาว่าอะไร/), { target: { value: "ตรงกับที่เดา" } });
    unmount();
    form();
    next();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("ช่วยหาคนมาลองหน่อย")).toBeTruthy();
    expect(screen.getByText("ไม่ได้ขออะไร")).toBeTruthy();
    // What the mentor sees, not a count of it: the note itself, the evidence and whether the last thing was done.
    expect(screen.getAllByText("ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง").length).toBeGreaterThan(0);
    expect(screen.getByText("สิ่งที่ตกลงกันไว้: ทำแล้ว")).toBeTruthy();
    expect(screen.getByText("ครูห้องสมุดเจอทุกวัน อีก 2 คนที่คุยเจอเดือนละครั้ง")).toBeTruthy();
    expect(screen.getByRole("button", { name: "ส่งเลย" })).toBeTruthy();
  });

  it("keeps a team at its stop, and says so, until it says the day", () => {
    const [idea] = SAMPLE_TEAMS.filter((team) => team.id === "h");
    const sent = sendWork(idea, { work: [], board: [], changed: "เดาว่ารีบ", help: "หาคนไม่ได้", answer: null, reaction: "none", happened: null, forWho: "เพื่อนเวรรดน้ำ", done: "yes", plan: null, proof: null }, "2027-01-04T21:01:00+07:00");
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "h", teams: SAMPLE_TEAMS.map((team) => (team.id === "h" ? sent : team)) }));
    const { unmount } = render(
      <LoopProvider>
        <TeamHome />
      </LoopProvider>,
    );
    expect(screen.getByText("ยานรออยู่สถานี 1 จนกว่าทีมจะบอกว่าคุยครบ 3 คนวันไหน")).toBeTruthy();
    expect(screen.getByRole("link", { name: "เกิดขึ้นแล้ว ส่งพร้อมบอกวัน" }).getAttribute("href")).toBe("/shift-high/loop/send");
    unmount();
    // It may send again to say the day, and what it asked help with is not lost.
    const { unmount: close } = form();
    expect(screen.getByLabelText(/^คุยครบ 3 คนวันไหน/)).toBeTruthy();
    expect(screen.getByDisplayValue("หาคนไม่ได้")).toBeTruthy();
    expect(screen.getByDisplayValue("เพื่อนเวรรดน้ำ")).toBeTruthy();
    expect(screen.getByDisplayValue("เดาว่ารีบ")).toBeTruthy();
    close();
    render(
      <LoopProvider>
        <StopLesson n={2} />
      </LoopProvider>,
    );
    expect(screen.getByText("ดูล่วงหน้า ทีมยังอยู่สถานี 1")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "เปิดบอร์ดของทีม" })).toBeNull();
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
