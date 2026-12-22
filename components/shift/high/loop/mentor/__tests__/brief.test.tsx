import { fireEvent, render, screen, within } from "@testing-library/react";

import { LoopProvider } from "@/components/shift/high/loop/LoopProvider";
import { MentorQueue } from "@/components/shift/high/loop/MentorQueue";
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

  it("opens with the weakest block, its evidence and the question", () => {
    open("b");
    const first = screen.getByRole("region", { name: /เสี่ยงสุดตอนนี้/ });
    expect(within(first).getByText("ร้านอาหารทุกร้านน่าจะเจอเหมือนกัน")).toBeInTheDocument();
    expect(within(first).getByText(blockById("who").ask)).toBeInTheDocument();
  });

  it("offers the block's small test, and asks why before a block is questioned", () => {
    open("b");
    expect(screen.getByDisplayValue(blockById("who").test)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "back" } });
    expect(screen.getByDisplayValue(blockById("back").test)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "who" } });

    fireEvent.click(screen.getAllByRole("radio", { name: "พี่ยังไม่แน่ใจ" })[0]);
    for (const box of screen.getAllByRole("textbox")) if (!(box as HTMLTextAreaElement).value) fireEvent.change(box, { target: { value: "เขียนแล้ว" } });
    fill(/ต้องเขียน/, "");
    send();
    expect(screen.getByRole("alert")).toHaveTextContent(blockById("who").name);

    fill(/ต้องเขียน/, "ร้านข้าวกับร้านกาแฟไม่เหมือนกัน");
    send();
    expect(screen.getByText(`พี่ยังไม่แน่ใจ: ${blockById("who").name} (ร้านข้าวกับร้านกาแฟไม่เหมือนกัน)`)).toBeInTheDocument();
    expect(screen.getByText(`ข้อที่ต้องทำต่อ ช่วยฐาน: ${blockById("who").name}`)).toBeInTheDocument();
  });

  it("shows the seen ticks only for work that waits for a yes", () => {
    open("b");
    expect(screen.queryByText("ติ๊กเฉพาะข้อที่เห็นหลักฐานแล้ว")).not.toBeInTheDocument();
  });

  it("shows them on the last stop", () => {
    open("d");
    expect(screen.getByText("ติ๊กเฉพาะข้อที่เห็นหลักฐานแล้ว")).toBeInTheDocument();
  });

  it("names the weakest block in the queue", () => {
    render(
      <LoopProvider>
        <MentorQueue />
      </LoopProvider>,
    );
    expect(screen.getByRole("link", { name: /ทีมสมมติ ข/ })).toHaveTextContent(blockById("who").name);
  });
});
