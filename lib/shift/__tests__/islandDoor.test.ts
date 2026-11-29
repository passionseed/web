import { deepLinkNext, opensAtDoor } from "@/lib/shift/islandDoor";

describe("island door", () => {
  it("keeps the island's own deep links for after sign-in", () => {
    expect(deepLinkNext({})).toBe("/shift/island");
    expect(deepLinkNext({ at: "board" })).toBe("/shift/island?at=board");
    expect(deepLinkNext({ do: "today" })).toBe("/shift/island?do=today");
    expect(deepLinkNext({ at: "canvas", do: "today" })).toBe("/shift/island?at=canvas&do=today");
  });

  it("drops the invitation's own values and anything that is not a short slug", () => {
    expect(deepLinkNext({ at: "door" })).toBe("/shift/island");
    expect(deepLinkNext({ at: "story" })).toBe("/shift/island");
    expect(deepLinkNext({ at: "seal" })).toBe("/shift/island");
    expect(deepLinkNext({ at: "//evil.example" })).toBe("/shift/island");
    expect(deepLinkNext({ do: "https://evil.example" })).toBe("/shift/island");
    expect(deepLinkNext({ at: ["board", "x"] })).toBe("/shift/island");
    expect(deepLinkNext({ do: "Today" })).toBe("/shift/island");
  });

  it("opens at the door when asked, for a deep link, from the home screen, or for a browser that has been in", () => {
    expect(opensAtDoor({ at: "door", seen: false })).toBe(true);
    expect(opensAtDoor({ at: "board", seen: false })).toBe(true);
    expect(opensAtDoor({ do: "today", seen: false })).toBe(true);
    expect(opensAtDoor({ src: "home", seen: false })).toBe(true);
    expect(opensAtDoor({ seen: true })).toBe(true);
  });

  it("keeps the story for a first visit, and whenever the story or the seal is asked for", () => {
    expect(opensAtDoor({ seen: false })).toBe(false);
    expect(opensAtDoor({ at: "story", seen: true })).toBe(false);
    expect(opensAtDoor({ at: "seal", seen: true })).toBe(false);
    expect(opensAtDoor({ at: "story", src: "home", seen: true })).toBe(false);
  });
});
