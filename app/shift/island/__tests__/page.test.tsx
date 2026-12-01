/** @jest-environment node */
import type { ReactElement } from "react";

import { IslandApp } from "@/components/shift/island/IslandApp";
import { IslandGate } from "@/components/shift/island/IslandGate";
import { IslandInvite } from "@/components/shift/island/IslandInvite";
import { InstallGate } from "@/components/shift/island/install/InstallGate";
import { InstallNudge } from "@/components/shift/island/install/InstallNudge";
import { IslandSeenMark } from "@/components/shift/island/islandSeen";
import { StartCard } from "@/components/shift/island/StartCard";
import type { IslandViewer as InviteViewer } from "@/lib/shift/islandInvite";
import type { IslandViewer as GameViewer } from "@/lib/supabase/shift-quests/types";

const loadIslandViewer = jest.fn();
const resolveIslandViewer = jest.fn();
const getIslandPage = jest.fn();

jest.mock("@/lib/supabase/shift-island-viewer", () => ({ loadIslandViewer: () => loadIslandViewer() }));
jest.mock("@/lib/supabase/shift-quests/viewer", () => ({ resolveIslandViewer: () => resolveIslandViewer() }));
jest.mock("@/lib/supabase/shift-quests/page", () => ({ getIslandPage: (v: unknown, o: unknown) => getIslandPage(v, o) }));
jest.mock("@/lib/shift-island/picture", () => ({ islandPicture: () => null }));
/** The request's cookies: only the island's seen flag matters here. */
const mockCookies = new Map<string, string>();
/** The request's user agent: a desktop browser unless a test says a phone (the install wall). */
const mockHeaders = new Map<string, string>();
jest.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (mockCookies.has(name) ? { name, value: mockCookies.get(name) } : undefined) }),
  headers: async () => ({ get: (name: string) => mockHeaders.get(name) ?? null }),
}));
const hasHackathonRegistration = jest.fn();
jest.mock("@/lib/hackathon/elemental/onboardExempt", () => ({ hasHackathonRegistration: () => hasHackathonRegistration() }));
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({}) }));

import Page from "../page";

const going: InviteViewer = {
  kind: "going",
  ticket: { nickname: "มิ้นต์", cohort: "SHIFT รุ่น 3" },
  discordUrl: null,
  confirmed: true,
};
const me = { name: "มิ้นต์", avatarUrl: null, staff: false };

function invite(viewer: InviteViewer) {
  loadIslandViewer.mockResolvedValue({ viewer, userId: viewer.kind === "signedOut" ? null : "u1", input: {} });
}

function game(viewer: Partial<GameViewer> & { state: GameViewer["state"] }) {
  resolveIslandViewer.mockResolvedValue(viewer);
}

/** Walks the page's server tree down to the invitation, the game or one of its cards. */
async function find(params: Record<string, string> = {}) {
  let node = (await Page({ searchParams: Promise.resolve(params) })) as ReactElement<Record<string, unknown>>;
  const wanted = new Set<unknown>([IslandInvite, IslandApp, IslandGate, StartCard, InstallGate]);
  for (let i = 0; i < 6 && !wanted.has(node.type); i++) {
    // The page's own Invitation wrapper is rendered; frames (IslandShell) are looked into.
    if (typeof node.type === "function" && node.type.name === "Invitation") {
      node = (node.type as (p: unknown) => ReactElement<Record<string, unknown>>)(node.props);
    } else {
      // A frame may hold small helpers (IslandSeenMark, InstallNudge) beside the screen itself.
      const kids = node.props.children as ReactElement<Record<string, unknown>> | ReactElement<Record<string, unknown>>[];
      node = Array.isArray(kids) ? (kids.find((kid) => wanted.has(kid?.type)) ?? kids[kids.length - 1]) : kids;
    }
  }
  return node;
}

/** The frame's children around the screen (the game's helpers), for the page's game states. */
async function frameKids(params: Record<string, string> = {}) {
  const frame = (await Page({ searchParams: Promise.resolve(params) })) as ReactElement<{ children: ReactElement[] | ReactElement }>;
  const kids = frame.props.children;
  return (Array.isArray(kids) ? kids : [kids]).map((kid) => kid?.type);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCookies.clear();
  mockHeaders.clear();
  hasHackathonRegistration.mockResolvedValue(false);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("/shift/island: one page for the invitation and the game", () => {
  it("shows a signed-out visitor the invitation, without asking the game", async () => {
    invite({ kind: "signedOut" });
    const node = await find();
    expect(node.type).toBe(IslandInvite);
    expect(node.props.door).toBeNull();
    expect(resolveIslandViewer).not.toHaveBeenCalled();
  });

  it("keeps an eligible student who has not RSVPed on the invitation", async () => {
    invite({ kind: "canRsvp" });
    game({ state: "not_started", me, actor: "a", userId: "u1" } as GameViewer);
    expect((await find()).type).toBe(IslandInvite);
  });

  it("opens the game's start card for an RSVPed, eligible student", async () => {
    invite(going);
    game({ state: "not_started", me, actor: "a", userId: "u1" } as GameViewer);
    expect((await find()).type).toBe(StartCard);
  });

  it("opens the game for an RSVPed player who has started", async () => {
    invite(going);
    game({ state: "ready", me, actor: "a", userId: "u1", session: {} } as GameViewer);
    getIslandPage.mockResolvedValue({ me, island: { project: null }, board: null, map: null });
    expect((await find()).type).toBe(IslandApp);
  });

  it("opens the quest board sheet from the bot's 🌐 board link (?at=board), and nothing else", async () => {
    invite(going);
    game({ state: "ready", me, actor: "a", userId: "u1", session: {} } as GameViewer);
    getIslandPage.mockResolvedValue({ me, island: { project: null }, board: null, map: null });
    expect((await find({ at: "board" })).props.initialPanel).toBe("board");
    expect((await find()).props.initialPanel).toBeUndefined();
    expect((await find({ at: "seal" })).props.initialPanel).toBeUndefined();
  });

  it("opens today's line from the daily DM and the home-screen icon (?do=today), and passes ?src= to the loader", async () => {
    invite(going);
    game({ state: "ready", me, actor: "a", userId: "u1", session: {} } as GameViewer);
    getIslandPage.mockResolvedValue({ me, island: { project: null }, board: null, map: null });
    expect((await find({ do: "today", src: "reminder" })).props.initialPanel).toBe("today");
    expect(getIslandPage).toHaveBeenLastCalledWith(expect.anything(), { src: "reminder" });
    // ?do=today wins over ?at=; anything else is ignored, and an unknown src is recorded as none.
    expect((await find({ do: "today", at: "board" })).props.initialPanel).toBe("today");
    expect((await find({ do: "tomorrow", src: "spam" })).props.initialPanel).toBeUndefined();
    expect(getIslandPage).toHaveBeenLastCalledWith(expect.anything(), { src: null });
  });

  it("lets staff into the game without an RSVP", async () => {
    invite({ kind: "notAlumni" });
    game({ state: "not_started", me: { ...me, staff: true }, actor: "a", userId: "u1" } as GameViewer);
    expect((await find()).type).toBe(StartCard);
  });

  it("puts the right door under the ticket when the game does not let an RSVPed visitor in yet", async () => {
    invite(going);
    game({ state: "no_discord", accountLabel: null } as GameViewer);
    expect((await find()).props.door).toBe("discord");

    game({ state: "not_eligible", reason: "no_role", me } as GameViewer);
    expect((await find()).props.door).toBe("waiting");

    game({ state: "unavailable", reason: "not_configured" } as GameViewer);
    expect((await find()).props.door).toBe("closed");
  });

  it("opens on the letter when sent back to the seal", async () => {
    invite({ kind: "canRsvp" });
    game({ state: "no_discord", accountLabel: null } as GameViewer);
    expect((await find({ at: "seal" })).props.initialScene).toBe("letter");
    expect((await find({ at: "elsewhere" })).props.initialScene).toBeUndefined();
  });

  it("shows a failed Discord sign-in from the ticket's door on the game's card", async () => {
    invite(going);
    game({ state: "no_discord", accountLabel: null } as GameViewer);
    const node = await find({ auth_error: "discord_auth" });
    expect(node.type).toBe(IslandGate);
    expect(node.props.authError).toBe("discord_auth");
    // An unknown code is ignored: the invitation, with its door.
    expect((await find({ auth_error: "made_up" })).type).toBe(IslandInvite);
  });

  it("marks the browser as one that has been in the game, and mounts the install nudge with the island", async () => {
    invite(going);
    game({ state: "ready", me, actor: "a", userId: "u1", session: {} } as GameViewer);
    getIslandPage.mockResolvedValue({ me, island: { project: null }, board: null, map: null });
    expect(await frameKids()).toEqual(expect.arrayContaining([IslandSeenMark, InstallNudge, IslandApp]));
    game({ state: "not_started", me, actor: "a", userId: "u1" } as GameViewer);
    expect(await frameKids()).toEqual(expect.arrayContaining([IslandSeenMark, StartCard]));
  });
});

describe("/shift/island: the door for a signed-out player who has been on the island", () => {
  it("opens at the one Discord button for ?at=door, with a way to the story", async () => {
    invite({ kind: "signedOut" });
    const node = await find({ at: "door" });
    expect(node.type).toBe(IslandGate);
    expect(node.props.viewer).toEqual({ state: "signed_out" });
    expect(node.props.next).toBe("/shift/island");
    expect(node.props.storyHref).toBe("/shift/island?at=story");
    expect(resolveIslandViewer).not.toHaveBeenCalled();
  });

  it("keeps a deep link for after sign-in", async () => {
    invite({ kind: "signedOut" });
    expect((await find({ do: "today" })).props.next).toBe("/shift/island?do=today");
    expect((await find({ at: "board" })).props.next).toBe("/shift/island?at=board");
  });

  it("opens at the door from the home screen, and for a browser with the seen cookie", async () => {
    invite({ kind: "signedOut" });
    expect((await find({ src: "home" })).type).toBe(IslandGate);
    mockCookies.set("shift_island_seen", "1");
    expect((await find()).type).toBe(IslandGate);
  });

  it("keeps the story for ?at=story, and for everyone who is signed in", async () => {
    mockCookies.set("shift_island_seen", "1");
    invite({ kind: "signedOut" });
    expect((await find({ at: "story" })).type).toBe(IslandInvite);
    invite({ kind: "canRsvp" });
    game({ state: "no_discord", accountLabel: null } as GameViewer);
    expect((await find({ at: "door" })).type).toBe(IslandInvite);
  });
});

const ANDROID_PHONE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("/shift/island: install first on an Android phone", () => {
  beforeEach(() => {
    invite(going);
    game({ state: "ready", me, actor: "a", userId: "u1", session: {} } as GameViewer);
    getIslandPage.mockResolvedValue({ me, island: { project: null }, board: null, map: null });
    jest.spyOn(console, "info").mockImplementation(() => {});
  });

  it("shows the wall in a phone browser, before the island loads (no open recorded)", async () => {
    mockHeaders.set("user-agent", ANDROID_PHONE);
    const node = await find({ do: "today", src: "reminder" });
    expect(node.type).toBe(InstallGate);
    expect(node.props.platform).toBe("android");
    expect(getIslandPage).not.toHaveBeenCalled();
  });

  it("opens the island from the home-screen icon, and on a desktop", async () => {
    mockHeaders.set("user-agent", ANDROID_PHONE);
    expect((await find({ do: "today", src: "home" })).type).toBe(IslandApp);
    mockHeaders.clear();
    expect((await find()).type).toBe(IslandApp);
  });

  it("keeps iPhones on the island while the iOS flag is off", async () => {
    mockHeaders.set("user-agent", IPHONE);
    expect((await find()).type).toBe(IslandApp);
  });

  it("lets hackathon sign-ups, staff and ?gate=off through", async () => {
    mockHeaders.set("user-agent", ANDROID_PHONE);
    hasHackathonRegistration.mockResolvedValue(true);
    expect((await find()).type).toBe(IslandApp);
    hasHackathonRegistration.mockResolvedValue(false);
    expect((await find({ gate: "off" })).type).toBe(IslandApp);
    mockCookies.set("shift_island_gate", "off");
    expect((await find()).type).toBe(IslandApp);
    mockCookies.clear();
    game({ state: "ready", me: { ...me, staff: true }, actor: "a", userId: "u1", session: {} } as GameViewer);
    expect((await find()).type).toBe(IslandApp);
  });

  it("opens the island when the hackathon check fails, rather than walling or crashing", async () => {
    mockHeaders.set("user-agent", ANDROID_PHONE);
    hasHackathonRegistration.mockRejectedValue(new Error("down"));
    expect((await find()).type).toBe(IslandApp);
  });
});
