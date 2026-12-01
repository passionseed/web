import { render, screen } from "@testing-library/react";

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

import { BeforeStart, type BeforeStartMember } from "../BeforeStart";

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
  researchCounts: false,
};

function renderWith(m: Partial<BeforeStartMember>) {
  return render(<BeforeStart token={"a".repeat(32)} data={{ members: [{ ...member, ...m }], handedIn: false }} />);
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
});
