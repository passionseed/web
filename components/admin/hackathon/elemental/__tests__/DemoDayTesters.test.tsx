import { render, screen } from "@testing-library/react";

import { DemoDayTesters } from "../DemoDayTesters";

jest.mock("@/app/admin/hackathon/demo-day/actions", () => ({ createTesterAction: jest.fn(), revokeTesterAction: jest.fn() }));

describe("DemoDayTesters", () => {
  it("offers a form to make a test link, with an optional Discord id for the letter", () => {
    render(<DemoDayTesters testers={[]} />);
    expect(screen.getByLabelText(/test student's name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/team name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/discord user id/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /make test link/i })).toBeInTheDocument();
  });

  it("lists live test links with the link to open and a way to revoke", () => {
    render(<DemoDayTesters testers={[{ id: "t1", fullName: "ทดสอบ", teamName: "ทีมทดสอบ", link: "https://x/hackathon/elemental/demo-day/test/abc", hasDiscord: true }]} />);
    expect(screen.getByDisplayValue("https://x/hackathon/elemental/demo-day/test/abc")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /revoke/i })).toBeInTheDocument();
    expect(screen.getByText(/ทีมทดสอบ · letter by DM/)).toBeInTheDocument();
  });
});
