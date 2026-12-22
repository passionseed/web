/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";

import { EMPTY_BLOCK, foundation } from "@/lib/shift-high/foundation";
import { weakPoint } from "@/lib/shift-high/loop";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

import { changesBlock, draftOf, lacksEvidence } from "./BlockFields";
import { FoundationCheck } from "./FoundationCheck";
import { LoopProvider } from "./LoopProvider";
import { RiskiestBlock } from "./RiskiestBlock";
import { SendWork } from "./SendWork";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/shift-high/loop" }));

const [teamA] = SAMPLE_TEAMS;

beforeEach(() => window.sessionStorage.clear());

describe("loop team side", () => {
  it("needs evidence above a guess and keeps a verdict when nothing changes", () => {
    expect(lacksEvidence({ level: "heard", text: "  ", item: "" })).toBe(true);
    expect(lacksEvidence({ level: "guess", text: "", item: "" })).toBe(false);
    expect(lacksEvidence({ level: "seen", text: "", item: "people" })).toBe(false);
    expect(changesBlock(teamA.foundation.who, draftOf(teamA.foundation.who))).toBe(false);
    expect(changesBlock(EMPTY_BLOCK, draftOf(EMPTY_BLOCK))).toBe(false);
  });

  it("traces back after a poor reaction, otherwise shows the riskiest block", () => {
    expect(weakPoint(teamA).block.id).toBe("who");
    expect(weakPoint(teamA).path?.map((b) => b.id)).toEqual(["used", "works", "promise", "today", "problem", "who"]);
    expect(weakPoint({ ...teamA, sends: [], foundation: foundation() }).path).toBeNull();
    render(<RiskiestBlock team={teamA} />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/shift-high/loop/foundation?block=who");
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
    window.sessionStorage.setItem("shift-high:loop-preview:4", JSON.stringify({ teams, minutes: 0 }));
    render(
      <LoopProvider>
        <FoundationCheck open="who" />
      </LoopProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "ทีมจะทำข้อนี้ก่อน" }));
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("asks who it is for and how people took it before sending", () => {
    render(
      <LoopProvider>
        <SendWork />
      </LoopProvider>,
    );
    fireEvent.click(screen.getByLabelText("ทำแล้ว"));
    const submit = () => fireEvent.submit(screen.getByRole("button", { name: "ส่งให้พี่ดู" }).closest("form")!);
    const alert = () => screen.getByRole("alert").textContent;
    submit();
    expect(alert()).toContain("ทำให้ใคร");
    fireEvent.change(screen.getByLabelText("งานนี้ทำให้ใคร"), { target: { value: "ม.6 ที่สอบหลายวิชาติดกัน" } });
    submit();
    expect(alert()).toContain("คนที่ลองรู้สึกยังไง");
    fireEvent.click(screen.getByLabelText("เฉยๆ"));
    submit();
    expect(alert()).toContain("ทำหรือพูดอะไร");
  });
});
