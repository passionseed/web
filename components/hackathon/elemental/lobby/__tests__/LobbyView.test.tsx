import { render, screen, within } from "@testing-library/react";

import { buildBoard, type BoardRegistrationRow, type BoardTeamRow } from "@/lib/hackathon/elemental/team-style-board";
import { lobbyTeams, openingAt, placeholderName, type LobbyPayload } from "@/lib/hackathon/elemental/lobby";
import { nameStyleCss, type TeamNameStyle } from "@/lib/hackathon/elemental/team-style";
import type { BoardYou } from "@/lib/hackathon/elemental/team-style-phase";

import { LobbyView } from "../LobbyView";

jest.mock("next/image", () => ({ __esModule: true, default: () => null }));

const END = new Date("2026-12-04T23:59:59+07:00");
const T1 = "11111111-aaaa-4aaa-8aaa-111111111111";
const T2 = "22222222-bbbb-4bbb-8bbb-222222222222";
const T3 = "33333333-cccc-4ccc-8ccc-333333333333";
const rid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const style: TeamNameStyle = { font: "pattaya", color: "flame", effect: "gradient", pair: "fire" };

/** Three teams through the same pipeline the lobby uses: a named one with an approved Story proof, a plain named one, a paid one with no name. */
function room(): LobbyPayload {
  const teams: BoardTeamRow[] = [
    { id: T1, boardName: "ไฟป่า", style, hidden: false, nameSetAt: "2026-12-01T09:00:00+07:00" },
    { id: T2, boardName: "Deep Blue", style: null, hidden: false, nameSetAt: "2026-12-01T08:00:00+07:00" },
    { id: T3, boardName: null, style: null, hidden: false },
  ];
  const reg = (n: number, teamId: string, fullName: string): BoardRegistrationRow & { fullName: string } => ({
    id: rid(n),
    teamId,
    boardName: null,
    status: "paid",
    memberCount: 1,
    source: null,
    createdAt: "2026-11-28T10:00:00+07:00",
    slipPath: null,
    style: null,
    hidden: false,
    schools: ["โรงเรียนสตรีวิทยา"],
    // A student's real name on the sign-up: it must never reach the room.
    fullName,
  });
  const entries = buildBoard({
    teams,
    registrations: [reg(1, T1, "สมหญิง ใจดี"), reg(2, T2, "สมชาย รักเรียน"), reg(3, T3, "มานี มีนา")],
    views: [],
    endsAt: END,
    storyProofs: [{ registrationId: rid(1), revokedAt: null, approvedAt: "2026-12-01T10:00:00+07:00" }],
  });
  const { teams: shown, people } = lobbyTeams(entries);
  const opening = openingAt();
  return { state: "waiting", teams: shown, people, openingAt: opening.toISOString(), now: new Date(opening.getTime() - 3600_000).toISOString() };
}

const you = (key: string, named = true): BoardYou => ({ key, shareHref: null, payHref: "/hackathon/elemental/home", editHref: "/hackathon/join/tok/team", devices: 0, named });
const keyOf = (data: LobbyPayload, name: string) => data.teams.find((t) => t.name === name)!.key;

describe("the waiting room shows each team's board name in its style", () => {
  it("draws a team's chosen name in its unlocked style, and an unnamed paid team as its placeholder", () => {
    const data = room();
    render(<LobbyView initial={data} poll={false} you={null} />);
    const tiles = within(screen.getByRole("list", { name: "ทีมในห้อง" }));
    expect(tiles.getByText("ไฟป่า")).toHaveStyle({ fontFamily: nameStyleCss(style).fontFamily as string });
    expect(tiles.getByText("Deep Blue")).toBeInTheDocument();
    const t3 = data.teams.find((t) => t.placeholder)!;
    expect(t3.name).toBe(placeholderName(t3.key));
    expect(tiles.getByLabelText(`${t3.name} (ยังไม่ตั้งชื่อ)`)).toBeInTheDocument();
  });

  it("never shows a student's name or school", () => {
    const { container } = render(<LobbyView initial={room()} poll={false} you={null} />);
    for (const text of ["สมหญิง", "สมชาย", "มานี", "สตรีวิทยา"]) expect(container.textContent).not.toContain(text);
  });
});

describe("the viewer's own team is easy to spot", () => {
  it("pins your team above the room with [คุณ], in its style, and doesn't repeat it in the grid", () => {
    const data = room();
    render(<LobbyView initial={data} poll={false} you={you(keyOf(data, "ไฟป่า"))} />);
    const pinned = screen.getByText("[คุณ]").closest("div")!.parentElement!;
    expect(within(pinned).getByText("ไฟป่า")).toHaveStyle({ fontFamily: nameStyleCss(style).fontFamily as string });
    const grid = within(screen.getByRole("list", { name: "ทีมในห้อง" }));
    expect(grid.queryByText("ไฟป่า")).toBeNull();
    expect(grid.getByText("Deep Blue")).toBeInTheDocument();
    // Back goes to the signed-in home.
    expect(screen.getAllByRole("link").some((a) => a.getAttribute("href") === "/hackathon/elemental/home")).toBe(true);
  });

  it("an unnamed paid team sees which placeholder is theirs, and the way to set a name", () => {
    const data = room();
    const mine = data.teams.find((t) => t.placeholder)!;
    render(<LobbyView initial={data} poll={false} you={you(mine.key, false)} />);
    expect(screen.getByText(`ทีมคุณอยู่ในห้องแล้ว ในชื่อ ${mine.name}`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ตั้งชื่อทีมก่อนเข้าห้อง/ })).toHaveAttribute("href", "/hackathon/join/tok/team");
  });

  it("pins nothing on the projector view", () => {
    const data = room();
    render(<LobbyView initial={data} poll={false} tv you={you(keyOf(data, "ไฟป่า"))} />);
    expect(screen.queryByText("[คุณ]")).toBeNull();
  });
});
