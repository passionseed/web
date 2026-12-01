import { render, screen } from "@testing-library/react";

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

import { BeforeStart, GROUP_NOTE, type BeforeStartMember } from "../BeforeStart";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }) }));
// The parent email form's server action: never called here.
jest.mock("@/app/hackathon/join/[token]/research-actions", () => ({}));

const member: BeforeStartMember = {
  id: "m1",
  position: 1,
  name: "มิว",
  parent: "waiting",
  parentEmailMasked: "p•••@gmail.com",
  parentLinkExpired: false,
  answered: true,
  needsAnswers: true,
  researchCounts: false,
};

function renderWith(m: Partial<BeforeStartMember>) {
  return render(<BeforeStart token={"a".repeat(32)} data={{ solo: true, members: [{ ...member, ...m }], handedIn: false }} handIn />);
}

describe("BeforeStart", () => {
  it("shows a parent sign-off staff recorded from LINE or paper as done", () => {
    renderWith({ parent: "agreed_offline" });
    expect(screen.getByText("ผู้ปกครองยินยอมให้เข้าร่วมงานแล้ว (แจ้งทีมงานทางไลน์หรือเอกสาร)")).toBeInTheDocument();
    // Nothing left to send.
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("renders a withdrawal with the LINE contact", () => {
    renderWith({ parent: "withdrawn" });
    expect(screen.getByText(new RegExp(`ผู้ปกครองถอนความยินยอม.*${SHIFT_PAYMENT.lineId}`))).toBeInTheDocument();
  });

  it("on a group sign-up, shows no questionnaire or research choice for anyone, only the parents", () => {
    const teammate = { ...member, needsAnswers: false, answered: false };
    render(
      <BeforeStart
        token={"a".repeat(32)}
        handIn
        data={{
          solo: false,
          members: [
            { ...teammate, id: "m1", name: "มิว", parent: "agreed", researchCounts: false },
            { ...teammate, id: "m2", position: 2, name: "ต้น", parent: "not_sent", parentEmailMasked: null },
          ],
          handedIn: false,
        }}
      />,
    );
    expect(screen.getByText(GROUP_NOTE)).toBeInTheDocument();
    expect(screen.queryByText("ตอบคำถามก่อนเริ่ม")).toBeNull();
    expect(screen.queryByText(/งานวิจัย/, { selector: "a" })).toBeNull();
    expect(screen.queryByText(/ให้ใช้ในงานวิจัย/)).toBeNull();
    expect(screen.getByText("ผู้ปกครองยินยอมแล้ว")).toBeInTheDocument();
  });
});

describe("BeforeStart's hand-in button (Big, 2026-12-01)", () => {
  const data = { solo: true, members: [member], handedIn: false };
  it("is left out before kickoff", () => {
    render(<BeforeStart token={"a".repeat(32)} data={data} handIn={false} />);
    expect(screen.queryByRole("link", { name: "ส่งผลงาน" })).toBeNull();
  });
  it("shows from kickoff on", () => {
    render(<BeforeStart token={"a".repeat(32)} data={data} handIn />);
    expect(screen.getByRole("link", { name: "ส่งผลงาน" })).toHaveAttribute("href", `/hackathon/join/${"a".repeat(32)}/hand-in`);
  });
});
