/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";

import { FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { PLAN_ASK, RESULT_ASK } from "@/lib/content/shift-high/stop-guide";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { EMPTY_BLOCK, foundation } from "@/lib/shift-high/foundation";
import { type LoopTeam, sendWork, weakPoint } from "@/lib/shift-high/loop";
import { SAMPLE_BOARDS, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

import { changesBlock, draftOf, lacksEvidence } from "./BlockFields";
import { BookTalk } from "./BookTalk";
import { FoundationCheck } from "./FoundationCheck";
import { LOOP_KEY, LoopProvider } from "./LoopProvider";
import { resultLine } from "./foundationLines";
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

beforeEach(() => window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "a", teams })));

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
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "a", teams: free }));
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
  const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  const next = () => tap("ต่อไป");
  const asked = () => screen.getByRole("heading", { level: 1 }).textContent;
  const write = (text: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });

  /** The team's own stop, 6, where there is something to try. */
  const atStop6 = () => {
    const teams = SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...teamA, focus: null } : team));
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "a", teams }));
    form();
    fireEvent.click(screen.getByLabelText("ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง"));
  };

  it("asks one question a screen, and stays there until it has an answer", () => {
    atStop6();
    fireEvent.click(screen.getByLabelText("ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง"));
    next();
    expect(screen.getByRole("alert").textContent).toBe("เลือกอย่างน้อย 1 ชิ้น");
    fireEvent.click(screen.getByLabelText("ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง"));
    next();
    // Who it is for is kept from the last work, so the next question is about the try. Picking one goes on.
    expect(asked()).toBe("คนลองแล้วเป็นยังไง");
    tap("เฉยๆ");
    expect(asked()).toBe(RESULT_ASK);
    expect(screen.queryByText(STOPS_COPY.note.ask)).toBeNull();
  });

  it("asks for a plan, not for what people did, when nobody has tried it", () => {
    atStop6();
    next();
    tap("ยังไม่มีใครลอง");
    expect(asked()).toBe(PLAN_ASK);
    next();
    expect(screen.getByText("เขียนสั้นๆ ว่าลองอะไร กับใคร วันไหน")).toBeTruthy();
    write("ให้ครูลองวันจันทร์");
    next();
    expect(asked()).toBe("พี่จะเห็นแบบนี้");
  });

  it("keeps what was typed after a reload, and shows it once more, each line open to change", () => {
    const { unmount } = form();
    expect(asked()).toBe("ทำแล้วหรือยัง");
    tap("ทำแล้ว");
    fireEvent.click(screen.getByLabelText("ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง"));
    unmount();
    form();
    next();
    // The first stops have nothing to try, so nobody is asked who tried it.
    expect(asked()).toBe(STOPS_COPY.note.ask);
    write("ตรงกับที่เดา");
    next();
    expect(asked()).toBe("พี่จะเห็นแบบนี้");
    for (const line of [/คุยเพิ่ม 2 คน\s*ทำแล้ว/, /ตรงกับที่เดา/, /ครูห้องสมุดเจอทุกวัน อีก 2 คนที่คุยเจอเดือนละครั้ง/, /ขอให้พี่ช่วย/]) expect(screen.getByRole("button", { name: line })).toBeTruthy();
    tap(/ทำให้ใคร/);
    write("ครูห้องสมุด");
    next();
    expect(asked()).toBe("พี่จะเห็นแบบนี้");
    expect(screen.getByRole("button", { name: /ครูห้องสมุด\s*แก้/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "ส่งเลย" })).toBeTruthy();
  });

  it("keeps a team at its stop, and says so, until it says the day", () => {
    const piece = { id: "p1", x: 0, y: 0, width: 160, height: 100, tone: "note" as const, text: "คุยแล้ว 1 คน" };
    const [idea] = SAMPLE_TEAMS.filter((team) => team.id === "h");
    const sent = sendWork(idea, { work: ["คุยแล้ว 1 คน"], board: [piece], changed: "เดาว่ารีบ", help: "หาคนไม่ได้", answer: null, reaction: "none", happened: null, forWho: "เพื่อนเวรรดน้ำ", done: "yes", plan: null, proof: null }, "2027-01-04T21:01:00+07:00");
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "h", added: { h: [piece] }, teams: SAMPLE_TEAMS.map((team) => (team.id === "h" ? sent : team)) }));
    const { unmount } = render(
      <LoopProvider>
        <TeamHome />
      </LoopProvider>,
    );
    expect(screen.getByRole("img", { name: "สถานี 1 จาก 7" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ทำแล้ว บอกวัน" }).getAttribute("href")).toBe("/shift-high/loop/send");
    unmount();
    // It may send again to say the day: that is the only thing asked, and nothing it sent is lost.
    const { unmount: close } = form();
    expect(asked()).toBe("คุยครบ 3 คนวันไหน");
    tap("ยังไม่เกิดขึ้น");
    for (const text of [/หาคนไม่ได้/, /เพื่อนเวรรดน้ำ/, /เดาว่ารีบ/, /ยังไม่เกิดขึ้น/]) expect(screen.getByRole("button", { name: text })).toBeTruthy();
    close();
    render(
      <LoopProvider>
        <StopLesson n={2} />
      </LoopProvider>,
    );
    expect(screen.getByText("ดูล่วงหน้า ทีมยังอยู่สถานี 1")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "เปิดบอร์ดของทีม" })).toBeNull();
  });

  it.each(SAMPLE_TEAMS.map((team) => [team.id]))("shows team %s one line and one button, and nothing else to read", (mineId) => {
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId, teams: SAMPLE_TEAMS }));
    const { container } = render(
      <LoopProvider>
        <TeamHome />
      </LoopProvider>,
    );
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(container.textContent!.length).toBeLessThan(170);
  });

  it("lets a team pick who to start with, change its mind, and end at the same people either way", () => {
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "h", teams: SAMPLE_TEAMS }));
    render(
      <LoopProvider>
        <StopLesson n={1} />
      </LoopProvider>,
    );
    const [direct, door] = STOPS[0].ways!;
    const board = () => screen.queryByRole("link", { name: "เปิดบอร์ดของทีม" });
    expect(board()).toBeNull();
    tap(new RegExp(door.label));
    for (const step of door.steps) expect(screen.getByText(step)).toBeTruthy();
    expect(screen.getByText(door.mind!).closest("details")).toBeNull();
    expect(screen.getByText(`“${door.say}”`)).toBeTruthy();
    expect(board()).toBeTruthy();
    tap("เปลี่ยนคนที่จะเริ่ม");
    tap(new RegExp(direct.label));
    for (const step of direct.steps) expect(screen.getByText(step)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(STOPS[0].go);
  });

  it("keeps a stop to its one line and three steps, with the rest folded and the safety rules in view", () => {
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "h", teams: SAMPLE_TEAMS }));
    const { container } = render(
      <LoopProvider>
        <StopLesson n={1} />
      </LoopProvider>,
    );
    expect(container.querySelectorAll("details[open]")).toHaveLength(0);
    tap(/คนที่เจอเรื่องนี้เอง/);
    for (const step of STOPS[0].steps) expect(screen.getByText(step)).toBeTruthy();
    expect(screen.getByText("ไม่ไปคนเดียว").closest("details")).toBeNull();
    expect(container.querySelectorAll("details[open]")).toHaveLength(0);
  });

  it("says a booked talk still stands, with a way back, and does not offer the same time again", () => {
    const talk = { at: "2027-01-22T19:00:00+07:00", kind: "evening" as const, mentorId: "big" };
    window.sessionStorage.setItem(LOOP_KEY, JSON.stringify({ mineId: "a", teams: SAMPLE_TEAMS.map((team) => (team.id === teamA.id ? { ...teamA, talk } : team)) }));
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
