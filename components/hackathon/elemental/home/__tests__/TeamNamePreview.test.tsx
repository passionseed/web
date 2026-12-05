import { act, fireEvent, render, screen, within } from "@testing-library/react";

import type { HomeNameStyle } from "@/lib/hackathon/elemental/home-facts";
import { placeholderName } from "@/lib/hackathon/elemental/lobby";
import { DEFAULT_STYLE, nameStyleCss } from "@/lib/hackathon/elemental/team-style";
import { presetById, STYLE_PRESETS } from "@/lib/hackathon/elemental/team-style-presets";

import { PREVIEW_COPY, TeamNamePreview } from "../TeamNamePreview";

const base: HomeNameStyle = {
  key: "tdemo0home",
  boardName: "ไฟป่าลุกโชน",
  style: DEFAULT_STYLE,
  devices: 0,
  storyUnlocked: false,
  storyProof: "none",
  editable: true,
};

function renderPreview(data: Partial<HomeNameStyle> = {}, opts: { shareHref?: string | null } = {}) {
  return render(
    <TeamNamePreview
      token={"a".repeat(32)}
      data={{ ...base, ...data }}
      shareHref={opts.shareHref === undefined ? "/hackathon/join/tok/share" : opts.shareHref}
      editHref="/hackathon/join/tok/team"
    />,
  );
}

const room = () => screen.getByRole("list", { name: PREVIEW_COPY.room });
const styleButton = (th: string) => screen.getByRole("radio", { name: new RegExp(`^${th}`) });
/** The styled span inside the lobby tile: the one carrying the font. */
const roomName = () => within(room()).getByText("ไฟป่าลุกโชน");

beforeEach(() => {
  global.fetch = jest.fn();
});

describe("the waiting-room preview", () => {
  it("draws the team's board name with the lobby's tile, in its saved style", () => {
    const wildfire = presetById("wildfire")!.style;
    renderPreview({ style: wildfire, storyUnlocked: true });
    expect(roomName()).toHaveStyle({ fontFamily: nameStyleCss(wildfire).fontFamily as string });
    expect(within(room()).getAllByRole("listitem")).toHaveLength(1);
  });

  it("shows an unnamed team as the room does: its placeholder, never a nickname, and a way to set a name", () => {
    renderPreview({ boardName: null });
    const name = placeholderName(base.key);
    expect(within(room()).getByLabelText(`${name} (ยังไม่ตั้งชื่อ)`)).toHaveTextContent(name);
    expect(screen.getByRole("link", { name: PREVIEW_COPY.setName })).toHaveAttribute("href", "/hackathon/join/tok/team");
  });
});

describe("style buttons: locked and unlocked", () => {
  it("starts with only the plain style open; the premium ones carry a lock", () => {
    renderPreview();
    expect(screen.getAllByRole("radio")).toHaveLength(STYLE_PRESETS.length);
    expect(styleButton("คลาสสิก")).toHaveAccessibleName("คลาสสิก");
    for (const p of STYLE_PRESETS.filter((p) => p.id !== "classic")) {
      expect(styleButton(p.th)).toHaveAccessibleName(`${p.th} ${PREVIEW_COPY.locked}`);
    }
    expect(styleButton("คลาสสิก")).toHaveAttribute("aria-checked", "true");
  });

  it("lets a locked style be tried in the preview but never saved", () => {
    renderPreview();
    fireEvent.click(styleButton("ไฟป่า"));
    expect(roomName()).toHaveStyle({ fontFamily: nameStyleCss(presetById("wildfire")!.style).fontFamily as string });
    expect(screen.getByText(PREVIEW_COPY.tryLocked)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: PREVIEW_COPY.use })).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("says how to unlock: an IG Story with 150+ views, checked by staff, linking to the Story section", () => {
    renderPreview();
    expect(screen.getByText(PREVIEW_COPY.unlockHow)).toHaveTextContent("150");
    expect(screen.getByRole("link", { name: PREVIEW_COPY.unlockLink })).toHaveAttribute("href", "/hackathon/join/tok/share#story");
  });

  it("while a screenshot waits for staff: still locked, and says it is waiting", () => {
    renderPreview({ storyProof: "pending" });
    expect(screen.getByText(PREVIEW_COPY.pending)).toBeInTheDocument();
    expect(styleButton("ไฟป่า")).toHaveAccessibleName(`ไฟป่า ${PREVIEW_COPY.locked}`);
    expect(screen.queryByRole("link", { name: PREVIEW_COPY.unlockLink })).toBeNull();
  });

  it("after staff reject it: still locked, with a way to send a new screenshot", () => {
    renderPreview({ storyProof: "revoked" });
    expect(screen.getByText(PREVIEW_COPY.revoked)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: PREVIEW_COPY.resend })).toHaveAttribute("href", "/hackathon/join/tok/share#story");
  });

  it("once staff approve a member's proof: every style open, and a picked one saves through the team-style route", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({}) });
    renderPreview({ storyUnlocked: true, storyProof: "unlocked" });
    expect(screen.getByText(PREVIEW_COPY.unlocked)).toBeInTheDocument();
    for (const p of STYLE_PRESETS) expect(styleButton(p.th)).toHaveAccessibleName(p.th);

    fireEvent.click(styleButton("ฟ้าค่ำ"));
    expect(screen.getByText(PREVIEW_COPY.unsaved)).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: PREVIEW_COPY.use }));
    });
    expect(global.fetch).toHaveBeenCalledWith(
      `/api/hackathon/elemental/${"a".repeat(32)}/team-style`,
      expect.objectContaining({ method: "POST", body: JSON.stringify({ style: presetById("dusk")!.style }) }),
    );
    expect(screen.getByText(PREVIEW_COPY.saved)).toBeInTheDocument();
    expect(screen.queryByText(PREVIEW_COPY.unsaved)).toBeNull();
  });

  it("shows the server's refusal if the unlock went away meanwhile", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false, json: async () => ({ error: "locked" }) });
    renderPreview({ storyUnlocked: true });
    fireEvent.click(styleButton("ป้ายร้าน"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: PREVIEW_COPY.use }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(PREVIEW_COPY.lockedError);
  });

  it("when sharing has closed and nothing is waiting, hides the locked styles instead of showing what can't be had", () => {
    renderPreview({}, { shareHref: null });
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    expect(styleButton("คลาสสิก")).toHaveAccessibleName("คลาสสิก");
    expect(screen.queryByText(PREVIEW_COPY.unlockHow)).toBeNull();
  });

  it("keeps a style built in the full editor as its own first option", () => {
    const own = { font: "chakra", color: "rose", effect: "solid", pair: "fire" } as const;
    renderPreview({ style: own, storyUnlocked: true });
    expect(screen.getAllByRole("radio")[0]).toHaveAccessibleName(PREVIEW_COPY.current);
    expect(screen.getAllByRole("radio")[0]).toHaveAttribute("aria-checked", "true");
  });
});

describe("pressure-free copy", () => {
  it("has no em dashes, streaks, countdowns or 'you missed'", () => {
    const all = Object.values(PREVIEW_COPY)
      .map((c) => (typeof c === "function" ? c("ทีมปริศนา ABCD") : c))
      .join("\n");
    expect(all).not.toMatch(/—|น้องๆ|พลาด|สตรีค|เหลือเวลา|รีบ/);
  });
});
