import { render, screen } from "@testing-library/react";

import { HomeNotFound } from "../HomeGate";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }), usePathname: () => "/" }));
jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));
// Server actions the shell imports: never called here.
jest.mock("@/app/hackathon/join/[token]/research-actions", () => ({}));

describe("HomeNotFound", () => {
  it("names the signed-in email and the Discord account that holds the seat, with a switch button", () => {
    render(<HomeNotFound elsewhere={{ email: "student@gmail.com", discordUsername: "gumanyes" }} />);
    expect(screen.getByRole("heading", { name: "การสมัครอยู่อีกบัญชี" })).toBeInTheDocument();
    expect(screen.getByText(/student@gmail\.com/)).toHaveTextContent("(gumanyes)");
    expect(screen.getByRole("button", { name: "ออกจากบัญชีนี้ แล้วเข้าด้วย Discord" })).toBeInTheDocument();
    expect(screen.queryByText("ไม่พบการสมัคร")).not.toBeInTheDocument();
  });

  it("keeps the plain not-found when no seat is elsewhere", () => {
    render(<HomeNotFound elsewhere={null} />);
    expect(screen.getByRole("heading", { name: "ไม่พบการสมัคร" })).toBeInTheDocument();
  });
});
