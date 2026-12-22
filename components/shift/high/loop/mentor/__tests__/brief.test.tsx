import { fireEvent, render, screen } from "@testing-library/react";

import { LoopProvider } from "@/components/shift/high/loop/LoopProvider";
import { TeamBrief } from "@/components/shift/high/loop/TeamBrief";
import { blockById } from "@/lib/content/shift-high/blocks";
import { weakPoint } from "@/lib/shift-high/loop";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

const teamOf = (id: string) => SAMPLE_TEAMS.find((team) => team.id === id)!;
const open = (id: string) =>
  render(
    <LoopProvider>
      <TeamBrief id={id} />
    </LoopProvider>,
  );
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "ส่งโน้ตถึงทั้งทีม" }));

beforeEach(() => window.sessionStorage.clear());
beforeAll(() => {
  window.scrollTo = jest.fn();
});

describe("the mentor's brief", () => {
  it("traces a poor reaction from the product down to the weak root", () => {
    const { block, path } = weakPoint(teamOf("b"));
    expect(block.id).toBe("who");
    expect(path?.map((step) => step.id)).toEqual(["used", "works", "promise", "today", "problem", "who"]);
  });

  it("uses the riskiest block when nobody reacted badly", () => {
    expect(weakPoint(teamOf("d"))).toMatchObject({ block: { id: "today" }, path: null });
  });

  it("shows the evidence first, and the suggestion only as one line that says it can be wrong", () => {
    open("e");
    const text = document.body.textContent ?? "";
    expect(text.indexOf("เดินขึ้นไปแล้วเต็ม")).toBeGreaterThan(-1);
    expect(text.indexOf("เดินขึ้นไปแล้วเต็ม")).toBeLessThan(text.indexOf("จึงผิดได้"));
    expect(screen.queryByRole("heading", { name: /เช็ก/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เปิดผลงานของทีม" })).toHaveAttribute("href", "/shift-high/loop/product/e");
  });

  it("puts who it is for in every answer side by side, in the team's words, and judges nothing", () => {
    open("f");
    const section = screen.getByRole("heading", { name: "ทีมบอกว่าทำให้ใคร" }).closest("section")!;
    const words = [...section.querySelectorAll("dd")].map((el) => el.textContent);
    expect(words).toEqual(teamOf("f").sends.map((item) => item.forWho));
    expect(new Set(words).size).toBe(3);
    expect(section.textContent).not.toMatch(/ไม่ตรง|ขัดกัน|เปลี่ยน/);
  });

  it("shows the last mentor's question and task once", () => {
    open("e");
    const { question, oneThing } = teamOf("e").notes[0];
    const text = document.body.textContent ?? "";
    for (const line of [question, oneThing]) expect(text.split(line)).toHaveLength(2);
  });

  it("lets the mentor pick another block than the suggested one, and the team then sees that one", () => {
    open("e");
    expect(weakPoint(teamOf("e")).block.id).toBe("today");
    for (const box of screen.getAllByRole("textbox")) fireEvent.change(box, { target: { value: "เขียนแล้ว" } });
    send();
    expect(screen.getByRole("alert")).toHaveTextContent("เลือกก่อน");

    fireEvent.click(screen.getByRole("radio", { name: "ใช้ได้จริง" }));
    fireEvent.click(screen.getAllByRole("radio", { name: "พี่ยังไม่แน่ใจ" })[0]);
    send();
    expect(screen.getByRole("alert")).toHaveTextContent("ใช้ได้จริง");
    fill(/ต้องเขียน/, "ตัวเลขไม่ตรงกับที่นั่งจริง");
    send();
    expect(screen.getByText("ข้อที่ต้องทำต่อ ช่วยฐาน: ใช้ได้จริง")).toBeInTheDocument();
    const saved = JSON.parse(window.sessionStorage.getItem("shift-high:loop-preview:4")!);
    expect(weakPoint(saved.teams.find((team: { id: string }) => team.id === "e")).block.id).toBe("works");
  });

  it("offers the picked block's small test", () => {
    open("b");
    fireEvent.click(screen.getByRole("radio", { name: /กลับมาใช้เอง/ }));
    expect(screen.getByDisplayValue(blockById("back").test)).toBeInTheDocument();
  });

  it("shows the seen ticks only for work that waits for a yes", () => {
    open("b");
    expect(screen.queryByText("ติ๊กเฉพาะข้อที่เห็นหลักฐานแล้ว")).not.toBeInTheDocument();
  });

  it("shows them on the last stop", () => {
    open("d");
    expect(screen.getByText("ติ๊กเฉพาะข้อที่เห็นหลักฐานแล้ว")).toBeInTheDocument();
  });
});
