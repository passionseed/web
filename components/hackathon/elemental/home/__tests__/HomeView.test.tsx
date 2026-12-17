import { fireEvent, render, screen, within } from "@testing-library/react";

import { demoHome, demoNow } from "@/lib/hackathon/elemental/home-demo";

import { CONNECT_DISCORD_LABEL } from "../../ConnectDiscord";
import { DISCORD_OUTCOME_COPY } from "../../PaidAccount";
import { openingLongTh } from "../../elemental-faq";
import { SAVE_THE_DATE_CONNECT } from "../../SaveTheDate";
import { HomeView } from "../HomeView";
import { BOARD_SETUP_COPY } from "../TeamBoardCard";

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

  it("after Discord, shows the island seat under next steps", () => {
    renderHome({ phase: "before", mentors: "1", island: "1" });
    const next = screen.getByRole("heading", { name: "ขั้นต่อไป" }).closest("section")!;
    expect(within(next).getByRole("link", { name: /ไปที่เกาะ/ })).toHaveAttribute("href", "/hackathon/elemental");
    // The mentor talk moved up, under the whiteboard.
    expect(within(next).queryByRole("link", { name: /จองเวลาคุย/ })).toBeNull();
  });

  it("puts the mentor talk right under the team's whiteboard", () => {
    renderHome({ phase: "before", mentors: "1", board: "1" });
    const board = screen.getByRole("link", { name: /เปิดไวท์บอร์ด/ });
    const mentors = screen.getByRole("link", { name: /จองเวลาคุย/ });
    expect(mentors).toHaveAttribute("href", "/hackathon/elemental/mentors");
    expect(mentors).toHaveTextContent("คุยกับพี่เจ้าของโจทย์หรือพี่ mentor");
    expect(board.nextElementSibling).toBe(mentors);
  });

  it("holds the mentor talk back until Discord is connected", () => {
    renderHome({ phase: "before", step: "discord", mentors: "1" });
    expect(screen.queryByRole("link", { name: /จองเวลาคุย/ })).toBeNull();
  });

  it("hides the mentor card while its flag is off", () => {
    renderHome({ phase: "before", island: "1" });
    expect(screen.queryByText("คุยกับพี่เจ้าของโจทย์หรือพี่ mentor")).toBeNull();
    expect(screen.queryByRole("link", { name: /จองเวลาคุย/ })).toBeNull();
  });

  it("puts the team's whiteboard right under the guidebook once the bot has made it", () => {
    renderHome({ phase: "before", mentors: "1", board: "1" });
    const guide = screen.getByRole("link", { name: /เปิดคู่มือ/ });
    const board = screen.getByRole("link", { name: /เปิดไวท์บอร์ด/ });
    expect(board).toHaveTextContent("ไวท์บอร์ดของทีม");
    expect(guide.nextElementSibling).toBe(board);
    // With no island card, nothing is left for the next steps.
    expect(screen.queryByRole("heading", { name: "ขั้นต่อไป" })).toBeNull();
  });

  it("still shows the whiteboard card before the team has a board, and asks for Discord in a popup", () => {
    renderHome({ phase: "before", mentors: "1" });
    expect(screen.queryByRole("link", { name: /เปิดไวท์บอร์ด/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /ไวท์บอร์ดของทีม/ }));
    const popup = screen.getByRole("alertdialog");
    expect(within(popup).getByText(BOARD_SETUP_COPY.team.title)).toBeInTheDocument();
    expect(within(popup).getByRole("link", { name: "เข้า Discord" })).toBeInTheDocument();
  });

  it("asks to sign in with Discord when the team's board is on the Discord account", () => {
    renderHome({ phase: "before", board: "other" });
    fireEvent.click(screen.getByRole("button", { name: /ไวท์บอร์ดของทีม/ }));
    const popup = screen.getByRole("alertdialog");
    expect(within(popup).getByText(BOARD_SETUP_COPY.otherAccount.title)).toBeInTheDocument();
    expect(within(popup).getByRole("button", { name: BOARD_SETUP_COPY.otherAccount.button })).toBeInTheDocument();
  });

  it("asks to set Discord up first when it isn't connected", () => {
    renderHome({ phase: "before", step: "discord" });
    fireEvent.click(screen.getByRole("button", { name: /ไวท์บอร์ดของทีม/ }));
    const popup = screen.getByRole("alertdialog");
    expect(within(popup).getByText(BOARD_SETUP_COPY.connect.title)).toBeInTheDocument();
    expect(within(popup).getByRole("button", { name: CONNECT_DISCORD_LABEL })).toBeInTheDocument();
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

describe("before kickoff: the save-the-date card, and no hand-in yet (Big, 2026-12-01)", () => {
  const heading = () => screen.getByRole("heading", { name: `เปิดงานบน Discord ${openingLongTh()} น.` });

  it("reads the opening from facts.ts", () => {
    expect(openingLongTh()).toBe("ศุกร์ 4 ธ.ค. 19:00");
  });

  it("puts the Discord connect step on the card while Discord isn't connected", () => {
    renderHome({ phase: "before", step: "discord" });
    const card = heading().closest("section")!;
    expect(within(card).getByRole("button", { name: CONNECT_DISCORD_LABEL })).toBeInTheDocument();
    expect(within(card).getByText(SAVE_THE_DATE_CONNECT)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "ส่งผลงาน" })).toBeNull();
  });

  it("keeps the date and the way into Discord once connected, still no hand-in", () => {
    renderHome({ phase: "before" });
    const card = heading().closest("section")!;
    expect(within(card).getByRole("link", { name: "เข้า Discord รอไว้เลย" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "ส่งผลงาน" })).toBeNull();
    // The before-you-start card is still there, without its hand-in button.
    expect(screen.getByRole("heading", { name: "ก่อนเริ่ม" })).toBeInTheDocument();
  });

  it("shows the hand-in step from kickoff on, and the save-the-date is gone", () => {
    renderHome({ phase: "opening" });
    expect(screen.getByRole("link", { name: "ส่งผลงาน" })).toHaveAttribute("href", "/hackathon/join/demo/hand-in");
    expect(screen.queryByRole("heading", { name: /เปิดงานบน Discord/ })).toBeNull();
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

describe("HomeView team room card", () => {
  test("open: links straight to the team's channel and names who isn't in Discord yet", () => {
    render(<HomeView data={demoHome({ phase: "before" })} now={demoNow({ phase: "before" })} demo />);
    expect(screen.getByRole("link", { name: /ห้องทีมใน Discord/ })).toHaveAttribute("href", "#");
    expect(screen.getByText(/ต้น ยังไม่ได้เข้า Discord/)).toBeInTheDocument();
  });

  test("not in Discord yourself: points to the main card's button, adds none of its own", () => {
    render(<HomeView data={demoHome({ phase: "before", step: "discord" })} now={demoNow({ phase: "before" })} demo />);
    expect(screen.getByText(/ห้องทีมจะขึ้นให้คุณหลังจากกดปุ่ม/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ห้องทีมใน Discord/ })).not.toBeInTheDocument();
  });
});

describe("HomeView Demo Day card in the card list (Angpao, 2026-12-09)", () => {
  function cardLinks() {
    const guide = screen.getByRole("link", { name: /เปิดคู่มือ/ });
    return within(guide.parentElement!).getAllByRole("link");
  }

  it("puts the form first in the card list for an invited team", () => {
    renderHome({ phase: "before", demoday: "none" });
    const first = cardLinks()[0];
    expect(first).toHaveAttribute("href", "/hackathon/elemental/demo-day/demo");
    expect(first).toHaveTextContent("Demo Day");
    expect(first).toHaveTextContent("ตอบแบบฟอร์ม");
  });

  it("says the answer is in once the parent has signed", () => {
    renderHome({ phase: "before", demoday: "done" });
    expect(cardLinks()[0]).toHaveTextContent("แก้คำตอบ");
  });

  it("shows no Demo Day card to a team that isn't invited", () => {
    renderHome({ phase: "before" });
    expect(cardLinks().some((a) => a.getAttribute("href")?.includes("demo-day"))).toBe(false);
  });
});
