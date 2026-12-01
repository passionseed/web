import { render, screen, within } from "@testing-library/react";

import { DiscordClaim, formatClaimCode } from "@/components/hackathon/elemental/DiscordClaim";

// The student pay page links Discord through main's ConnectDiscord flow and no
// longer shows /join codes (founder decision 2026-11-30). DiscordClaim stays as
// the staff fallback view of issued codes, so only the component is tested here.

function rowFor(name: string): HTMLElement {
  const li = screen.getByText(name).closest("li");
  if (!li) throw new Error(`no row for ${name}`);
  return li;
}

describe("DiscordClaim", () => {
  it("says codes are coming when none were issued", () => {
    render(<DiscordClaim memberNames={["River"]} codes={[]} />);
    expect(screen.getByTestId("discord-claim")).toBeInTheDocument();
    expect(screen.queryByTestId("claim-command")).not.toBeInTheDocument();
  });

  it("marks a used code and a position without one", () => {
    render(
      <DiscordClaim
        memberNames={["A", "B", "C", "D", "E", "F"]}
        codes={[1, 2, 3, 4, 5].map((position) => ({ position, code: "ABCDEFGH", claimed: position === 1 }))}
      />,
    );
    expect(within(rowFor("A")).getByText("ใช้แล้ว")).toBeInTheDocument();
    expect(within(rowFor("B")).queryByText("ใช้แล้ว")).not.toBeInTheDocument();
    expect(within(rowFor("F")).queryByTestId("claim-command")).not.toBeInTheDocument();
  });

  it("formats an 8-character code in two groups", () => {
    expect(formatClaimCode("ABCDEFGH")).toBe("ABCD-EFGH");
    expect(formatClaimCode("ABC")).toBe("ABC");
  });
});
