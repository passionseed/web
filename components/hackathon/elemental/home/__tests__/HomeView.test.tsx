import { render, screen, within } from "@testing-library/react";

import { demoHome, demoNow } from "@/lib/hackathon/elemental/home-demo";

import { CONNECT_DISCORD_LABEL } from "../../ConnectDiscord";
import { DISCORD_OUTCOME_COPY } from "../../PaidAccount";
import { HomeView } from "../HomeView";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }), usePathname: () => "/" }));
jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));
// Server actions the cards import: the demo never calls them.
jest.mock("@/app/hackathon/join/[token]/research-actions", () => ({}));

function renderHome(q: Record<string, string>, discordOutcome: "joined" | null = null) {
  return render(<HomeView data={demoHome(q)} now={demoNow(q)} discordOutcome={discordOutcome} demo />);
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

describe("HomeView and a stored island conflict", () => {
  it("never shows the way into Discord as done, even from an old ?discord=joined link: only the line to ask staff", () => {
    renderHome({ phase: "opening", conflict: "1" }, "joined");
    const lines = screen.getAllByRole("status").map((el) => el.textContent);
    expect(lines).toContain(DISCORD_OUTCOME_COPY.conflict);
    expect(screen.queryByRole("link", { name: "เข้า Discord" })).toBeNull();
  });

  it("without a conflict the same home opens Discord", () => {
    renderHome({ phase: "opening" }, "joined");
    expect(screen.getByRole("link", { name: "เข้า Discord" })).toHaveAttribute("href", "https://discord.gg/demo");
    expect(screen.queryByText(DISCORD_OUTCOME_COPY.conflict!)).toBeNull();
  });
});

describe("HomeView: the team name as the waiting room shows it", () => {
  it("shows the preview with the lobby's tile and the style buttons", () => {
    renderHome({ phase: "before" });
    const section = screen.getByRole("heading", { name: "ชื่อทีมในห้องรอ" }).closest("section")!;
    expect(within(section).getByRole("list", { name: "ตัวอย่างในห้องรอ" })).toHaveTextContent("ไฟป่าลุกโชน");
    expect(within(section).getAllByRole("radio").length).toBeGreaterThan(1);
  });

  it("an unnamed team's header uses the same placeholder as the room, never a nickname", () => {
    renderHome({ phase: "before", step: "name" });
    const header = screen.getByRole("banner");
    expect(header).toHaveTextContent(/ทีมปริศนา [2-9A-Z]{4}/);
    expect(header).not.toHaveTextContent("มิว");
  });

  it("has no preview before the board launches", () => {
    renderHome({ phase: "before", look: "off" });
    expect(screen.queryByRole("heading", { name: "ชื่อทีมในห้องรอ" })).toBeNull();
  });
});
