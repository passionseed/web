import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";

import { askToTalk, readTalk } from "@/app/shift/island/talk-actions";
import type { TalkLatest, TalkState } from "@/lib/shift-island/talk";

import { STUCK, TALK } from "../copy";
import { clearAllDrafts } from "../drafts";
import { StuckSheet } from "../StuckSheet";
import { TalkButton } from "../talk/TalkButton";
import { TalkPanel } from "../talk/TalkPanel";
import { TALK_POLL_MS } from "../talk/useTalk";

jest.mock("@/app/shift/island/talk-actions", () => ({ askToTalk: jest.fn(), readTalk: jest.fn() }));
jest.mock("@/app/shift/island/actions", () => ({ askForHelp: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../IslandSheet", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    IslandSheet: ({ open, title, children }: { open: boolean; title: string; children: unknown }) =>
      open ? createElement("div", { role: "dialog", "aria-label": title }, children as never) : null,
  };
});

const ID = "11111111-2222-4333-8444-555555555555";
const INSTANCE = "11111111-1111-4111-8111-000000000002";
const JOIN = "https://discord.com/channels/300000000000000100/300000000000000201";
const NOW = 1_796_150_000;

const OPEN: TalkState = { open: true, from: "19:00", to: "22:00", laterToday: false, waitMinutes: 15, latest: null };

function latest(status: TalkLatest["status"], extra: Partial<TalkLatest> = {}): TalkLatest {
  return { id: ID, kind: "stuck", status, askedAt: NOW, answeredAt: status === "answered" ? NOW + 120 : null, joinUrl: status === "answered" ? JOIN : null, ...extra };
}

const mockedAsk = askToTalk as jest.MockedFunction<typeof askToTalk>;
const mockedRead = readTalk as jest.MockedFunction<typeof readTalk>;

beforeEach(() => {
  clearAllDrafts();
  mockedAsk.mockReset();
  mockedRead.mockReset();
  jest.useFakeTimers();
  jest.setSystemTime(new Date((NOW + 60) * 1000));
});

afterEach(() => {
  jest.useRealTimers();
});

function panel(talk: TalkState, onTalk = jest.fn()) {
  return render(<TalkPanel talk={talk} onTalk={onTalk} instanceId={INSTANCE} fallback={<p>help form</p>} ask={mockedAsk} read={mockedRead} />);
}

describe("the HUD button", () => {
  it("is a labelled wood button with the bubble, opening a sheet", () => {
    const onOpen = jest.fn();
    render(<TalkButton talk={OPEN} onOpen={onOpen} />);
    const button = screen.getByRole("button", { name: TALK.buttonLabel });
    expect(button).toHaveTextContent(TALK.button);
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button.querySelector("svg")).not.toBeNull();
    expect(screen.queryByTestId("talk-dot")).toBeNull();
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalled();
  });

  it("lights a dot while a request waits or a mentor just went, never for a missed one", () => {
    const { rerender } = render(<TalkButton talk={{ ...OPEN, latest: latest("waiting") }} onOpen={jest.fn()} />);
    expect(screen.getByTestId("talk-dot")).toBeInTheDocument();
    rerender(<TalkButton talk={{ ...OPEN, latest: latest("answered") }} onOpen={jest.fn()} />);
    expect(screen.getByTestId("talk-dot")).toBeInTheDocument();
    rerender(<TalkButton talk={{ ...OPEN, latest: latest("missed") }} onOpen={jest.fn()} />);
    expect(screen.queryByTestId("talk-dot")).toBeNull();
  });
});

describe("the talk mode", () => {
  it("offers the two kinds (progress first), an optional line, and says the talk is in a group room", () => {
    panel(OPEN);
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByRole("radio", { name: new RegExp(TALK.kinds.progress) })).toBeChecked();
    expect(screen.getByRole("radio", { name: new RegExp(TALK.kinds.stuck) })).not.toBeChecked();
    expect(screen.getByLabelText(TALK.line)).toHaveAttribute("maxLength", "280");
    expect(screen.getByText(TALK.fine)).toBeInTheDocument();
  });

  it("sends the kind, the line and the quest, then shows the waiting state", async () => {
    const waiting = { ...OPEN, latest: latest("waiting") };
    mockedAsk.mockResolvedValue({ ok: true, data: { talk: waiting } });
    const onTalk = jest.fn();
    panel(OPEN, onTalk);
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(TALK.kinds.stuck) }));
    fireEvent.change(screen.getByLabelText(TALK.line), { target: { value: "  deploy ไม่ขึ้น " } });
    fireEvent.click(screen.getByRole("button", { name: TALK.send }));
    await waitFor(() => expect(mockedAsk).toHaveBeenCalledWith({ kind: "stuck", line: "deploy ไม่ขึ้น", instanceId: INSTANCE }));
    await waitFor(() => expect(onTalk).toHaveBeenCalledWith(waiting));
    expect(toast.success).toHaveBeenCalledWith(TALK.sent);
  });

  it("sends with no line at all", async () => {
    mockedAsk.mockResolvedValue({ ok: true, data: { talk: OPEN } });
    panel(OPEN);
    fireEvent.click(screen.getByRole("button", { name: TALK.send }));
    await waitFor(() => expect(mockedAsk).toHaveBeenCalledWith({ kind: "progress", line: null, instanceId: INSTANCE }));
  });

  it("shows a refusal in Thai and keeps the form", async () => {
    mockedAsk.mockResolvedValue({ ok: false, code: "too_many_open", error: "รอเรื่องเดิมก่อน" });
    panel(OPEN);
    fireEvent.click(screen.getByRole("button", { name: TALK.send }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("รอเรื่องเดิมก่อน"));
    expect(screen.getByRole("button", { name: TALK.send })).toBeInTheDocument();
  });

  it("waits, asking again every 20 seconds, and shows the room once a mentor goes", async () => {
    const answered = { ...OPEN, latest: latest("answered") };
    mockedRead.mockResolvedValue({ ok: true, data: { talk: answered } });
    const onTalk = jest.fn();
    const { rerender } = panel({ ...OPEN, latest: latest("waiting") }, onTalk);
    expect(screen.getByRole("status")).toHaveTextContent(TALK.waiting);
    expect(screen.getByText(TALK.waitingHint(15))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: TALK.send })).toBeNull();
    expect(mockedRead).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(TALK_POLL_MS);
    });
    expect(mockedRead).toHaveBeenCalledTimes(1);
    expect(onTalk).toHaveBeenCalledWith(answered);
    rerender(<TalkPanel talk={answered} onTalk={onTalk} instanceId={INSTANCE} fallback={null} ask={mockedAsk} read={mockedRead} />);
    expect(screen.getByRole("status")).toHaveTextContent(TALK.answered);
    expect(screen.getByRole("link", { name: TALK.join })).toHaveAttribute("href", JOIN);
    // Answered: no more asking.
    await act(async () => {
      jest.advanceTimersByTime(TALK_POLL_MS * 3);
    });
    expect(mockedRead).toHaveBeenCalledTimes(1);
  });

  it("never asks while the tab is hidden", async () => {
    mockedRead.mockResolvedValue({ ok: true, data: { talk: { ...OPEN, latest: latest("waiting") } } });
    const hidden = jest.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    panel({ ...OPEN, latest: latest("waiting") });
    await act(async () => {
      jest.advanceTimersByTime(TALK_POLL_MS * 2);
    });
    expect(mockedRead).not.toHaveBeenCalled();
    hidden.mockReturnValue("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(mockedRead).toHaveBeenCalledTimes(1);
    hidden.mockRestore();
  });

  it("says where to find the room when the page has no link", () => {
    panel({ ...OPEN, latest: latest("answered", { joinUrl: null }) });
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(TALK.joinInHelp)).toBeInTheDocument();
  });

  it("turns a wait that ran out into the neutral note, with a fresh ask inside the hours", () => {
    jest.setSystemTime(new Date((NOW + 16 * 60) * 1000));
    panel({ ...OPEN, latest: latest("waiting") });
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(TALK.missed);
    // Never "you missed", never a blame word.
    expect(status.textContent).not.toMatch(/พลาด|หายไป|ไม่ได้มา|ทำไม/);
    fireEvent.click(screen.getByRole("button", { name: TALK.again }));
    expect(screen.getByRole("button", { name: TALK.send })).toBeInTheDocument();
  });

  it("outside the hours: the missed note says when พี่ is around, with no fresh ask", () => {
    panel({ ...OPEN, open: false, latest: latest("missed") });
    expect(screen.getByRole("status")).toHaveTextContent(TALK.missed);
    expect(screen.getByText(TALK.after("19:00", "22:00"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: TALK.again })).toBeNull();
  });

  it("outside the hours: when พี่ is around, and the usual help form", () => {
    const { rerender } = panel({ ...OPEN, open: false, laterToday: true });
    expect(screen.getByRole("status")).toHaveTextContent(TALK.later("19:00", "22:00"));
    expect(screen.getByText(TALK.leave)).toBeInTheDocument();
    expect(screen.getByText("help form")).toBeInTheDocument();
    rerender(<TalkPanel talk={{ ...OPEN, open: false }} onTalk={jest.fn()} instanceId={null} fallback={<p>help form</p>} ask={mockedAsk} read={mockedRead} />);
    expect(screen.getByRole("status")).toHaveTextContent(TALK.after("19:00", "22:00"));
    expect(screen.queryByRole("radio")).toBeNull();
  });
});

describe("the stuck sheet", () => {
  const target = { instanceId: INSTANCE, title: "ลงมือสร้างชิ้นแรก" };

  it("opens in talk mode with a talk state", () => {
    render(<StuckSheet open target={target} onClose={jest.fn()} talk={OPEN} onTalk={jest.fn()} />);
    expect(screen.getByRole("dialog", { name: TALK.heading })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: TALK.send })).toBeInTheDocument();
  });

  it("outside the hours keeps the usual help form under the hours", () => {
    render(<StuckSheet open target={target} onClose={jest.fn()} talk={{ ...OPEN, open: false }} onTalk={jest.fn()} />);
    expect(screen.getByLabelText(STUCK.label)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: STUCK.send })).toBeInTheDocument();
  });

  it("is the help form as before without one", () => {
    render(<StuckSheet open target={target} onClose={jest.fn()} />);
    expect(screen.getByRole("dialog", { name: STUCK.heading })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: TALK.send })).toBeNull();
  });
});
