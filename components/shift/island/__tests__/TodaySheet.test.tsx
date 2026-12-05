import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ROUND_AFTER, ROUND_AFTER_AWAY, ROUND_BOOKED, ROUND_LIVE_LISTEN, ROUND_OPEN } from "../__fixtures__/updateRound";
import { UPDATE_ROUND } from "../daily/copy";
import { TodaySheet } from "../daily/TodaySheet";

jest.mock("@/app/shift/island/round-actions", () => ({ bookRound: jest.fn(), cancelRound: jest.fn() }));
jest.mock("../IslandSheet", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    IslandSheet: ({ open, title, children }: { open: boolean; title: string; children: unknown }) =>
      open ? createElement("div", { role: "dialog", "aria-label": title }, children as never) : null,
  };
});

const FIRE = "https://discord.com/channels/1/2";

function sheet(round = ROUND_OPEN, over: Partial<Parameters<typeof TodaySheet>[0]> = {}) {
  const book = jest.fn().mockResolvedValue({ ok: true, data: { round: ROUND_BOOKED } });
  const cancel = jest.fn().mockResolvedValue({ ok: true, data: { round: ROUND_OPEN } });
  const onNote = jest.fn();
  render(<TodaySheet open onClose={jest.fn()} round={round} campfireUrl={FIRE} staff={false} onNote={onNote} book={book} cancel={cancel} {...over} />);
  return { book, cancel, onNote };
}

describe("TodaySheet", () => {
  it("leads with P'Seed's invitation, the 3 things, the total and one button", () => {
    sheet();
    expect(screen.getByRole("dialog", { name: UPDATE_ROUND.title })).toBeInTheDocument();
    expect(screen.getByText(UPDATE_ROUND.invite("19:10", true))).toBeInTheDocument();
    expect(screen.getByRole("list", { name: UPDATE_ROUND.threeLabel }).querySelectorAll("li")).toHaveLength(3);
    expect(screen.getByText(UPDATE_ROUND.count(3))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: UPDATE_ROUND.book })).toBeInTheDocument();
    expect(document.querySelector("[data-seed-host='pseed']")).toHaveAttribute("data-mood", "idle");
  });

  it("books the open night, then shows the seat: total, time, Discord room and cancel", async () => {
    const { book, cancel } = sheet();
    fireEvent.click(screen.getByRole("button", { name: UPDATE_ROUND.book }));
    await waitFor(() => expect(screen.getByText(UPDATE_ROUND.bookedBubble("19:10", true))).toBeInTheDocument());
    expect(book).toHaveBeenCalledWith({ day: "2026-12-01" });
    expect(screen.getByText(UPDATE_ROUND.count(4))).toBeInTheDocument();
    expect(screen.getByText(UPDATE_ROUND.when("19:10"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: UPDATE_ROUND.discord })).toHaveAttribute("href", FIRE);
    // The seat can show before the booking transition settles; cancel stays disabled until it does.
    await waitFor(() => expect(screen.getByRole("button", { name: UPDATE_ROUND.cancel })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: UPDATE_ROUND.cancel }));
    await waitFor(() => expect(screen.getByRole("button", { name: UPDATE_ROUND.book })).toBeInTheDocument());
    expect(cancel).toHaveBeenCalledWith({ day: "2026-12-01" });
  });

  it("shows a refusal in Thai and keeps the button", async () => {
    const book = jest.fn().mockResolvedValue({ ok: false, code: "round_closed", error: "วงนี้ปิดจองแล้ว" });
    sheet(ROUND_OPEN, { book });
    fireEvent.click(screen.getByRole("button", { name: UPDATE_ROUND.book }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("วงนี้ปิดจองแล้ว"));
    expect(screen.getByRole("button", { name: UPDATE_ROUND.book })).toBeInTheDocument();
  });

  it("after the round: tonight in neutral words above tomorrow's booking", () => {
    sheet(ROUND_AFTER);
    expect(screen.getByRole("status")).toHaveTextContent(UPDATE_ROUND.joined);
    expect(screen.getByText(UPDATE_ROUND.invite("19:10", false))).toBeInTheDocument();
  });

  it("a seat that stayed empty is just 'the round is over', never 'you missed'", () => {
    sheet(ROUND_AFTER_AWAY);
    expect(screen.getByRole("status")).toHaveTextContent(UPDATE_ROUND.over);
    expect(document.body.textContent).not.toMatch(/พลาด|ยังไม่ได้|ไม่มา/);
  });

  it("while the round is on, anyone may listen at the public campfire", () => {
    sheet(ROUND_LIVE_LISTEN);
    expect(screen.getByText(UPDATE_ROUND.listen)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: UPDATE_ROUND.discord })).toHaveAttribute("href", FIRE);
  });

  it("staff see the total with no button", () => {
    sheet({ ...ROUND_OPEN, canBook: false }, { staff: true });
    expect(screen.queryByRole("button", { name: UPDATE_ROUND.book })).toBeNull();
    expect(screen.getByText(UPDATE_ROUND.staffNote)).toBeInTheDocument();
  });

  it("keeps the daily note as a small second way", () => {
    const { onNote } = sheet();
    fireEvent.click(screen.getByRole("button", { name: UPDATE_ROUND.orNote }));
    expect(onNote).toHaveBeenCalled();
  });

  it("P'Seed notices the team's time together in Discord today, and says the day counts at 15 minutes of the student's own", () => {
    sheet(ROUND_OPEN, { together: { todayMinutes: 16, teamMinutes: 42, live: false } });
    expect(screen.getByText(UPDATE_ROUND.together(42), { exact: false })).toBeInTheDocument();
    expect(screen.getByText(UPDATE_ROUND.togetherCounted, { exact: false })).toBeInTheDocument();
  });

  it("under 15 minutes of the student's own: the minutes, not yet the count; in voice now with nothing counted: the team is talking", () => {
    sheet(ROUND_OPEN, { together: { todayMinutes: 5, teamMinutes: 30, live: true } });
    expect(screen.getByText(UPDATE_ROUND.together(30), { exact: false })).toBeInTheDocument();
    expect(screen.queryByText(UPDATE_ROUND.togetherCounted, { exact: false })).toBeNull();
  });

  it("in voice now with no minutes yet: a quiet line, no number", () => {
    sheet(ROUND_OPEN, { together: { todayMinutes: 0, teamMinutes: 0, live: true } });
    expect(screen.getByText(UPDATE_ROUND.togetherLive)).toBeInTheDocument();
  });

  it("has no em or en dash in any of its words", () => {
    const words = JSON.stringify(UPDATE_ROUND) + UPDATE_ROUND.invite("19:10", true) + UPDATE_ROUND.count(2);
    expect(words).not.toMatch(/[—–]/);
    expect(words).not.toMatch(/น้องๆ|สตรีค|พลาด/);
  });
});
