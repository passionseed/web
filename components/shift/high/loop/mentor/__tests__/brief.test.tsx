import { fireEvent, render, screen } from "@testing-library/react";

import { LOOP_KEY, LoopProvider } from "@/components/shift/high/loop/LoopProvider";
import { MentorQueue } from "@/components/shift/high/loop/MentorQueue";
import { NoteForm } from "@/components/shift/high/loop/NoteForm";
import { Pings } from "@/components/shift/high/loop/Pings";
import { PlaceCheck } from "@/components/shift/high/loop/PlaceCheck";
import { TeamBrief } from "@/components/shift/high/loop/TeamBrief";
import { blockById } from "@/lib/content/shift-high/blocks";
import { ONE_STUDENT, PLACE_CHECKS } from "@/lib/content/shift-high/safety";
import { NOTE_LINES, STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { weakPoint } from "@/lib/shift-high/loop";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

const teamOf = (id: string) => SAMPLE_TEAMS.find((team) => team.id === id)!;
const open = (id: string) =>
  render(
    <LoopProvider>
      <TeamBrief id={id} />
    </LoopProvider>,
  );
const note = (id: string) =>
  render(
    <LoopProvider>
      <NoteForm id={id} />
    </LoopProvider>,
  );
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const write = (text: string, i = 0) => fireEvent.change(screen.getAllByRole("textbox")[i], { target: { value: text } });
const say = (text: string) => {
  write(text);
  tap("ต่อไป");
};
const asked = () => screen.getByRole("heading", { level: 1 }).textContent;
const saved = (id: string) => JSON.parse(window.sessionStorage.getItem(LOOP_KEY)!).teams.find((team: { id: string }) => team.id === id);
/** What is in view before anything is opened, without the team's own board. */
const inView = (container: HTMLElement) => {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const el of copy.querySelectorAll("details > :not(summary), svg, .sr-only")) el.remove();
  return copy.textContent!;
};

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/shift-high/loop/mentor" }));

beforeEach(() => window.sessionStorage.clear());
beforeAll(() => {
  window.scrollTo = jest.fn();
});

describe("the mentor's brief", () => {
  it("traces a poor reaction from the product down to the weak root", () => {
    const { block, path } = weakPoint(teamOf("e"));
    expect(block.id).toBe("today");
    expect(path?.map((step) => step.id)).toEqual(["used", "works", "promise", "today", "problem", "who"]);
  });

  it("uses the riskiest block when nobody reacted badly", () => {
    expect(weakPoint(teamOf("d"))).toMatchObject({ block: { id: "today" }, path: null });
  });

  it.each(SAMPLE_TEAMS.filter((team) => team.sends.length > 0 || team.stuck).map((team) => [team.id]))("keeps team %s to a minute of reading, with the rest folded", (id) => {
    const { container } = open(id);
    expect(container.querySelectorAll("details[open]")).toHaveLength(0);
    expect(inView(container).length).toBeLessThan(900);
  });

  it("shows what the team wants, what happened and two questions, with the suggestion folded and said to be fallible", () => {
    open("e");
    const { help, happened } = teamOf("e").sends.at(-1)!;
    for (const line of [help!, happened!, ...STOP_GUIDES[5].guide.map((guide) => guide.ask)]) expect(screen.getAllByText(line).some((el) => !el.closest("details"))).toBe(true);
    expect(screen.getByText(/จึงผิดได้/).closest("details")).not.toBeNull();
    expect(screen.getByRole("link", { name: "เปิดผลงานของทีม" })).toHaveAttribute("href", "/shift-high/loop/product/e");
    expect(screen.getByRole("link", { name: "คุยแล้ว เขียนโน้ต" })).toHaveAttribute("href", "/shift-high/loop/mentor/e/note");
  });

  it("puts who it is for in every answer side by side, in the team's words, and judges nothing", () => {
    open("f");
    const list = screen.getByText("ทำให้ใคร").closest("details")!.querySelector("dl")!;
    const words = [...list.querySelectorAll("dd")].map((el) => el.textContent);
    expect(words).toEqual(teamOf("f").sends.map((item) => item.forWho));
    expect(new Set(words).size).toBe(3);
    expect(list.textContent).not.toMatch(/ไม่ตรง|ขัดกัน|เปลี่ยน/);
  });

  it("says what to do when one student turns up, in view, with the whole rule a tap away", () => {
    open("b");
    expect(screen.getByText(ONE_STUDENT.glance).closest("summary")).not.toBeNull();
    for (const line of ONE_STUDENT.mentor) expect(screen.getAllByText(line).length).toBeGreaterThan(0);
  });

  it("shows how sure the team is and how it went as two things", () => {
    open("e");
    const block = screen.getAllByText("คนใช้แล้วได้ผล").map((el) => el.closest("li")).find(Boolean)!;
    expect(block.textContent).toContain("รู้จากไหนเห็นคนทำจริง");
    expect(block.textContent).toContain("ผลที่ออกมาเฉยๆ");
  });
});

describe("the mentor's note", () => {
  /** Up to the question about the riskiest block, for a team with days to confirm. */
  const start = (id: string) => {
    const view = note(id);
    say("เห็นโน้ต 5 คน");
    return view;
  };

  it("asks one thing a screen, picks nothing for the mentor, and the team then gets the mentor's block", () => {
    note("e");
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    say("เห็นโน้ต 5 คน");
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    tap("ต่อไป");
    expect(asked()).toBe(NOTE_LINES.unseen.label);
    say("ใครเป็นคนนับ");
    tap(STOP_GUIDES[5].guide[0].ask);
    tap("ต่อไป");
    expect(screen.queryByRole("button", { pressed: true })).toBeNull();
    tap("ใช้ได้จริง");
    // The block's small test is offered behind a tap, and the field stays the team's own.
    expect(screen.getByText(blockById("works").test).closest("details")).not.toBeNull();
    expect(screen.getAllByRole("textbox")[0]).toHaveValue("");
    write("นับที่นั่งจริงเทียบกับแอป");
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toHaveTextContent("วันไหน");
    write("วันเสาร์", 1);
    tap("ต่อไป");
    expect(asked()).toBe("ทีมจะเห็นแบบนี้");
    tap("ส่งให้ทั้งทีม");
    const team = saved("e");
    expect(team.focus).toMatchObject({ text: "นับที่นั่งจริงเทียบกับแอป", when: "วันเสาร์", block: "works" });
    expect(team.confirmed).toEqual([1, 4, 5]);
    expect(team.talk).toBeNull();
    expect(weakPoint(team).block.id).toBe("works");
  });

  it("wants a reason for a doubt, and drops one left without it", () => {
    start("e");
    tap("ยังไม่เห็นเลย");
    say("ใครเป็นคนนับ");
    say("ใครนับ");
    tap("ไม่มีเป็นพิเศษ");
    write("นับใหม่");
    write("วันเสาร์", 1);
    tap("ต่อไป");
    tap(/พี่มองแต่ละเรื่อง/);
    fireEvent.click(screen.getAllByRole("radio", { name: "พี่ยังไม่แน่ใจ" })[0]);
    tap("เสร็จแล้ว");
    expect(screen.getByRole("alert")).toHaveTextContent("ใครเจอหนักสุด");
    tap("← กลับ");
    expect(screen.getByRole("button", { name: /พี่มองแต่ละเรื่อง.*ข้ามได้/ })).toBeInTheDocument();
    tap("ส่งให้ทั้งทีม");
    expect(saved("e").confirmed).toEqual([1, 4]);
    expect(saved("e").focus.block).toBeNull();
  });

  it("keeps a half-written note after a reload", () => {
    start("e").unmount();
    note("e");
    expect(asked()).toBe("เห็นหลักฐานข้อไหนแล้ว");
  });

  it("passes the last stop only with both checks seen, and never asks about it elsewhere", () => {
    start("d");
    tap("ยังไม่เห็นเลย");
    expect(asked()).toBe("ผ่านสถานีสุดท้ายไหม");
    const [one, two] = screen.getAllByRole("checkbox");
    fireEvent.click(one);
    expect(screen.queryByRole("button", { name: "ผ่าน" })).toBeNull();
    fireEvent.click(two);
    tap("ผ่าน");
    say("ใช้กับวงอื่น");
    say("ใครควรเห็นอีก");
    tap("ไม่มีเป็นพิเศษ");
    write("ส่งให้อีกโรงเรียน");
    write("วันเสาร์", 1);
    tap("ต่อไป");
    tap("ส่งให้ทั้งทีม");
    expect(saved("d").finished).toBe(true);
  });
});

describe("the mentor's queue", () => {
  it("lists who waits and each place to check, in few words", () => {
    const { container } = render(
      <LoopProvider>
        <MentorQueue />
      </LoopProvider>,
    );
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/shift-high/loop/mentor/c");
    expect(screen.getByRole("link", { name: /ห้องปกครองโรงเรียนสมมติ/ })).toHaveAttribute("href", "/shift-high/loop/mentor/g/place");
    expect(inView(container).length).toBeLessThan(400);
  });

  it("puts my teams, nobody's and the ones that waited too long first, and folds the rest", () => {
    render(
      <LoopProvider>
        <MentorQueue />
      </LoopProvider>,
    );
    const folded = screen.getByRole("link", { name: /ทีมสมมติ ง/, hidden: true });
    expect(folded.closest("details")).not.toBeNull();
    for (const [name, line] of [["ค", "ยังไม่มีพี่ดูแล"], ["จ", "คุย"], ["ฉ", "รอมาเกิน 1 วันแล้ว"]]) {
      const row = screen.getByRole("link", { name: new RegExp(`ทีมสมมติ ${name}.*${line}`) });
      expect(row.closest("details")).toBeNull();
    }
  });

  it("opens a place only once every line is ticked", () => {
    render(
      <LoopProvider>
        <PlaceCheck id="g" />
      </LoopProvider>,
    );
    for (const line of PLACE_CHECKS) {
      expect(screen.getByRole("button")).toBeDisabled();
      fireEvent.click(screen.getByLabelText(line));
    }
    tap("ให้ทีมไปได้");
    expect(saved("g").place.checked).toBe(true);
    expect(asked()).toContain("ได้แล้ว");
  });
});

describe("a team's mentors", () => {
  it("takes on a team nobody looks after, and then cannot leave it alone", () => {
    open("c");
    tap("ฉันดูแลทีมนี้เอง");
    expect(saved("c").mentors).toEqual(["พี่สมมติ 2"]);
    expect(screen.queryByText("ยังไม่มีพี่ดูแลทีมนี้")).toBeNull();
    expect(screen.getByText(/ต้องมีพี่อย่างน้อย 1 คน/)).toBeInTheDocument();
    expect(screen.queryByText("ให้พี่คนอื่นดูแลต่อ")).toBeNull();
  });

  it("joins another mentor's team, and may leave it again", () => {
    open("d");
    fireEvent.click(screen.getByText("ช่วยดูแลทีมนี้ด้วย"));
    expect(saved("d").mentors).toEqual(["พี่สมมติ 1", "พี่สมมติ 2"]);
    fireEvent.click(screen.getByText("ให้พี่คนอื่นดูแลต่อ"));
    expect(saved("d").mentors).toEqual(["พี่สมมติ 1"]);
  });

  it("shows each ping with who it is for and a way to the team", () => {
    render(
      <LoopProvider>
        <Pings />
      </LoopProvider>,
    );
    const ping = screen.getByText(/ทีมสมมติ จ ส่งงาน/).closest("li")!;
    expect(ping).toHaveTextContent("@พี่สมมติ 2");
    expect(ping.querySelector("a")).toHaveAttribute("href", "/shift-high/loop/mentor/e");
    expect(screen.getByRole("link", { name: "ตรวจที่" })).toHaveAttribute("href", "/shift-high/loop/mentor/g/place");
  });
});
