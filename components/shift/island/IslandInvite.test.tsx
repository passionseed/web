import { act, fireEvent, render, screen } from "@testing-library/react";

import { FOLD, ISLAND_DOOR, LETTER_CHAPTERS, PROLOGUE, SEAL, TICKET } from "@/lib/content/shift-island-invite";

import { IslandInvite } from "./IslandInvite";
import { VOYAGE_COPY } from "./voyage/copy";
import { VOYAGE_HREF } from "./voyage/link";

const FESTIVAL = "เทศกาลเปิดอยู่ตอนนี้";

const goToDoor = jest.fn();
jest.mock("./islandSeen", () => ({
  ...jest.requireActual("./islandSeen"),
  goToDoor: (href: string) => goToDoor(href),
}));
const scrollIntoView = jest.fn();
let reducedMotion = false;

beforeEach(() => {
  scrollIntoView.mockReset();
  reducedMotion = false;
  Element.prototype.scrollIntoView = scrollIntoView;
  // jsdom has none; the prologue observes its line markers.
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query.includes("reduce") && reducedMotion,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
});

it("opens on the prologue by default", () => {
  render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} />);
  expect(screen.getByText(PROLOGUE[0])).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: LETTER_CHAPTERS[0].title })).not.toBeInTheDocument();
});

it("opens on the letter, not the prologue, when sent back to the seal", () => {
  render(<IslandInvite viewer={{ kind: "signedOut" }} festival={FESTIVAL} initialScene="letter" />);
  expect(screen.getByRole("heading", { name: LETTER_CHAPTERS[0].title })).toBeInTheDocument();
  expect(screen.queryByText(PROLOGUE[0])).not.toBeInTheDocument();
});

it("brings an alumnus back from sign-in straight to a focused seal", () => {
  render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} initialScene="letter" />);
  const seal = screen.getByRole("button", { name: SEAL.press });
  expect(seal).toHaveFocus();
  expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
});

it("jumps to the seal without smooth scrolling under reduced motion", () => {
  reducedMotion = true;
  render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} initialScene="letter" />);
  expect(screen.getByRole("button", { name: SEAL.press })).toHaveFocus();
  expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: "auto" }));
});

it("does not move focus to the seal when the letter opens on its own", () => {
  render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} />);
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it("offers a signed-out player already on the island a way straight in with Discord", () => {
  render(<IslandInvite viewer={{ kind: "signedOut" }} festival={FESTIVAL} initialScene="letter" />);
  expect(screen.getByText(ISLAND_DOOR.returning)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: ISLAND_DOOR.discordCta })).toBeInTheDocument();
});

it("keeps the Discord way in for signed-out visitors only", () => {
  render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} initialScene="letter" />);
  expect(screen.queryByText(ISLAND_DOOR.returning)).not.toBeInTheDocument();
});

it("passes the page's door to the ticket of an RSVPed visitor", () => {
  render(
    <IslandInvite
      viewer={{ kind: "going", ticket: { nickname: "มายด์", cohort: "SHIFT[1]" }, discordUrl: null, confirmed: true }}
      festival={FESTIVAL}
      door="waiting"
    />,
  );
  expect(screen.getByRole("heading", { name: TICKET.heading })).toBeInTheDocument();
  expect(screen.getByText(ISLAND_DOOR.waiting)).toBeInTheDocument();
});

it("folds the letter away to show the island and opens it again", () => {
  jest.useFakeTimers();
  window.scrollTo = jest.fn();
  try {
    render(<IslandInvite viewer={{ kind: "signedOut" }} festival={FESTIVAL} initialScene="letter" />);
    const letter = screen.getByRole("article");

    fireEvent.click(screen.getByRole("button", { name: FOLD.close }));
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(letter).not.toBeVisible();
    const open = screen.getByRole("button", { name: FOLD.open });
    expect(open).toHaveFocus();

    fireEvent.click(open);
    expect(letter).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: LETTER_CHAPTERS[0].title })).toHaveFocus();
    expect(screen.queryByRole("button", { name: FOLD.open })).not.toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
});

it("offers the ship on the ticket right after the seal, and only then", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    status: 200,
    json: () => Promise.resolve({ ok: true, ticket: { nickname: "มายด์", cohort: "SHIFT[1]" }, discordUrl: null, confirmed: true }),
  } as Response);
  render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} initialScene="letter" />);
  expect(screen.queryByRole("link", { name: VOYAGE_COPY.board })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: SEAL.press }));
  const board = await screen.findByRole("link", { name: VOYAGE_COPY.board }, { timeout: 3000 });
  expect(board).toHaveAttribute("href", VOYAGE_HREF);
});

it("offers no ship on a ticket the page already has a door for", () => {
  render(
    <IslandInvite
      viewer={{ kind: "going", ticket: { nickname: "มายด์", cohort: "SHIFT[1]" }, discordUrl: null, confirmed: true }}
      festival={FESTIVAL}
      door="closed"
    />,
  );
  expect(screen.queryByRole("link", { name: VOYAGE_COPY.board })).toBeNull();
});

describe("the door for a player who has been on the island", () => {
  beforeEach(() => {
    goToDoor.mockReset();
    window.localStorage.clear();
    window.history.replaceState(null, "", "/shift/island");
  });

  afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("offers a first-time signed-out visitor the story, with a quiet way to the door", () => {
    render(<IslandInvite viewer={{ kind: "signedOut" }} festival={FESTIVAL} />);
    expect(screen.getByText(PROLOGUE[0])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: ISLAND_DOOR.returning })).toHaveAttribute("href", "/shift/island?at=door");
    expect(goToDoor).not.toHaveBeenCalled();
  });

  it("sends a signed-out browser that has been in the game straight to the door", () => {
    window.localStorage.setItem("shift-island:seen", "1");
    render(<IslandInvite viewer={{ kind: "signedOut" }} festival={FESTIVAL} />);
    expect(goToDoor).toHaveBeenCalledWith("/shift/island?at=door");
  });

  it("keeps the story when it was asked for, or for a visitor who is signed in", () => {
    window.localStorage.setItem("shift-island:seen", "1");
    window.history.replaceState(null, "", "/shift/island?at=story");
    render(<IslandInvite viewer={{ kind: "signedOut" }} festival={FESTIVAL} />);
    render(<IslandInvite viewer={{ kind: "canRsvp" }} festival={FESTIVAL} />);
    expect(goToDoor).not.toHaveBeenCalled();
    expect(screen.getAllByText(PROLOGUE[0])).toHaveLength(2);
    // Only the signed-out visitor is offered the door.
    expect(screen.getAllByRole("link", { name: ISLAND_DOOR.returning })).toHaveLength(1);
  });
});
