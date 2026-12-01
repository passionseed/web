import { render, screen, within } from "@testing-library/react";

import { demoHome, demoNow } from "@/lib/hackathon/elemental/home-demo";

import { CONNECT_DISCORD_LABEL } from "../../ConnectDiscord";
import { HomeView } from "../HomeView";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }), usePathname: () => "/" }));
jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));
// Server actions the cards import: the demo never calls them.
jest.mock("@/app/hackathon/join/[token]/research-actions", () => ({}));

function renderHome(q: Record<string, string>) {
  return render(<HomeView data={demoHome(q)} now={demoNow(q)} demo />);
}

describe("HomeView next steps", () => {
  it("keeps the connect button's label word for word (an email quotes it)", () => {
    expect(CONNECT_DISCORD_LABEL).toBe("เข้า Discord ด้วยบัญชีของเรา");
    renderHome({ phase: "before", step: "discord", mentors: "1", island: "1" });
    expect(screen.getByRole("button", { name: CONNECT_DISCORD_LABEL })).toBeInTheDocument();
    // Before Discord, the next steps wait.
    expect(screen.queryByRole("heading", { name: "ขั้นต่อไป" })).toBeNull();
  });

  it("after Discord, shows the island seat and the mentor talk", () => {
    renderHome({ phase: "before", mentors: "1", island: "1" });
    const next = screen.getByRole("heading", { name: "ขั้นต่อไป" }).closest("section")!;
    expect(within(next).getByRole("link", { name: "ไปที่เกาะ" })).toHaveAttribute("href", "/hackathon/elemental");
    expect(within(next).getByRole("link", { name: "จองเวลาคุย" })).toHaveAttribute("href", "/hackathon/elemental/mentors");
    expect(within(next).getByText("คุยกับพี่เจ้าของโจทย์หรือพี่ mentor")).toBeInTheDocument();
  });

  it("hides the mentor card while its flag is off", () => {
    renderHome({ phase: "before", island: "1" });
    expect(screen.queryByText("คุยกับพี่เจ้าของโจทย์หรือพี่ mentor")).toBeNull();
    expect(screen.queryByRole("link", { name: "จองเวลาคุย" })).toBeNull();
  });

  it("shows nothing extra when neither page is live", () => {
    renderHome({ phase: "before" });
    expect(screen.queryByRole("heading", { name: "ขั้นต่อไป" })).toBeNull();
  });
});
