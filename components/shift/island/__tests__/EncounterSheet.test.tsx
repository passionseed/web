import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ENCOUNTER_ODDS, type EncounterState } from "@/lib/shift-island/encounter";
import { clipMs, revealClip } from "@/lib/shift-island/encounter-art";
import type { MyTree } from "@/lib/supabase/shift-quests/types";

import { ENCOUNTER } from "../copy";
import { EncounterChest } from "../encounter/EncounterChest";
import { EncounterSheet } from "../encounter/EncounterSheet";

jest.mock("@/app/shift/island/encounter-actions", () => ({ openEncounter: jest.fn() }));
jest.mock("@/app/shift/island/tree-actions", () => ({ pickGift: jest.fn() }));
jest.mock("../useIslandRefresh", () => ({ refreshIsland: jest.fn() }));
let reduced = true;
jest.mock("../useReducedMotion", () => ({ useReducedMotion: () => reduced }));
jest.mock("../IslandSheet", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    IslandSheet: ({ open, title, footer, children }: { open: boolean; title: string; footer: unknown; children: unknown }) =>
      open ? createElement("div", { role: "dialog", "aria-label": title }, children as never, footer as never) : null,
  };
});

const GIFT = "7b0e9d0a-1111-4222-8333-444455556666";
const TREE = {
  seed: "oak",
  equipped: { shape: "shape:round", leaf: "leaf:forest", bark: "bark:oak", bloom: "bloom:cream" },
  owned: ["shape:round", "leaf:forest", "bark:oak", "bloom:cream"],
  gifts: [],
  roots: { count: 2, recent: 0 },
  stage: 5,
  ambition: null,
} as unknown as MyTree;

const state = (over: Partial<EncounterState> = {}): EncounterState => ({ odds: { ...ENCOUNTER_ODDS }, mine: 1, kept: false, chests: [], ...over });

function sheet(s: EncounterState, open = jest.fn(), pick = jest.fn()) {
  pick.mockResolvedValue({ ok: true, data: { tree: TREE } });
  render(<EncounterSheet open onClose={jest.fn()} state={s} tree={TREE} onTree={jest.fn()} openEncounter={open} pickGift={pick} />);
  return { open, pick };
}

afterEach(() => {
  reduced = true;
  jest.useRealTimers();
});

describe("EncounterSheet", () => {
  it("shows the odds and that it is free, always", () => {
    sheet(state());
    expect(screen.getByText(ENCOUNTER.odds(ENCOUNTER_ODDS))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ENCOUNTER.open })).toBeInTheDocument();
  });

  it("opens the viewer's own encounter in the database, reveals it, puts it on the tree and P'Seed cheers", async () => {
    const open = jest.fn().mockResolvedValue({
      ok: true,
      data: { state: "opened", item: "leaf:jade", rarity: "rare", gift: { id: GIFT, options: ["leaf:jade"] }, left: 0 },
    });
    const { pick } = sheet(state(), open);
    fireEvent.click(screen.getByRole("button", { name: ENCOUNTER.open }));
    await waitFor(() => expect(screen.getByText(ENCOUNTER.got("สีใบ หยก"))).toBeInTheDocument());
    expect(open).toHaveBeenCalledTimes(1);
    expect(pick).toHaveBeenCalledWith(GIFT, "leaf:jade");
    expect(screen.getByText(ENCOUNTER.rarity.rare)).toBeInTheDocument();
    expect(document.querySelector("[data-mood='happy']")).not.toBeNull();
    expect(screen.queryByRole("button", { name: ENCOUNTER.more })).toBeNull();
  });

  it("reveals a teammate's chest without a roll, then offers the next one", async () => {
    const open = jest.fn();
    const { pick } = sheet(state({ mine: 1, chests: [{ gift: GIFT, item: "bloom:spark", rarity: "very_rare" }] }), open);
    fireEvent.click(screen.getByRole("button", { name: ENCOUNTER.reveal }));
    await waitFor(() => expect(screen.getByText(ENCOUNTER.rarity.very_rare)).toBeInTheDocument());
    expect(open).not.toHaveBeenCalled();
    expect(pick).toHaveBeenCalledWith(GIFT, "bloom:spark");
    expect(screen.getByRole("button", { name: ENCOUNTER.more })).toBeInTheDocument();
  });

  it("says P'Seed keeps it when the team owns everything: never a loss", async () => {
    const open = jest.fn().mockResolvedValue({ ok: true, data: { state: "kept", left: 1 } });
    sheet(state(), open);
    fireEvent.click(screen.getByRole("button", { name: ENCOUNTER.open }));
    await waitFor(() => expect(screen.getByText(ENCOUNTER.kept)).toBeInTheDocument());
  });

  it("plays the reveal frame by frame without reduced motion, then lands", async () => {
    reduced = false;
    jest.useFakeTimers();
    sheet(state({ mine: 0, chests: [{ gift: GIFT, item: "bark:teak", rarity: "common" }] }));
    fireEvent.click(screen.getByRole("button", { name: ENCOUNTER.reveal }));
    expect(screen.getByRole("img", { name: ENCOUNTER.revealAlt("เปลือกไม้ ไม้สัก", ENCOUNTER.rarity.common) })).toBeInTheDocument();
    expect(screen.queryByText(ENCOUNTER.got("เปลือกไม้ ไม้สัก"))).toBeNull();
    const clip = revealClip("common", "bark:teak");
    await act(async () => {
      jest.advanceTimersByTime(clipMs(clip));
    });
    expect(screen.getByText(ENCOUNTER.got("เปลือกไม้ ไม้สัก"))).toBeInTheDocument();
  });
});

describe("EncounterChest", () => {
  it("is a button that names how many wait, and opens the sheet", () => {
    const onOpen = jest.fn();
    render(<EncounterChest count={2} left={10} top={20} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: ENCOUNTER.chest(2) }));
    expect(onOpen).toHaveBeenCalled();
    expect(screen.getByText("2")).toBeInTheDocument();
  });
});
