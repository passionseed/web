import { act, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";

import { setDailyDm } from "@/app/shift/island/social-actions";
import { lintText } from "@/lib/marketing/copyRules";
import { dailyStateFrom, socialFrom, type SocialState } from "@/lib/shift-island/social";

import { QuestCard } from "../QuestTile";
import type { QuestView } from "../model";
import { SOCIAL } from "../social/copy";
import { MentorSeen } from "../social/MentorSeen";
import { SocialPills, cameFromDailyDm } from "../social/SocialPills";
import { useDailyDm, type DailyDm } from "../social/useDailyDm";

jest.mock("@/app/shift/island/social-actions", () => ({ setDailyDm: jest.fn(async () => ({ ok: true, data: null })) }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const INSTANCE = "0f0f0f0f-0000-4000-8000-000000000001";
const OTHER = "0f0f0f0f-0000-4000-8000-000000000002";

const social = (over: Partial<SocialState> = {}): SocialState => ({
  seen: [],
  checks: {},
  checkedToday: 0,
  peerWaiting: 0,
  daily: { enabled: true, dm: true, hour: 19 },
  ...over,
});

const daily = (over: Partial<DailyDm> = {}): DailyDm => ({ shown: true, on: true, pending: false, set: jest.fn(), ...over });

describe("socialFrom", () => {
  it("keeps only the promised shape", () => {
    expect(
      socialFrom({
        seen: [INSTANCE, "nope", 3],
        checks: [{ instance_id: INSTANCE, count: 2 }, { instance_id: "x", count: 1 }, { instance_id: OTHER, count: 0 }],
        checked_today: 1,
        peer_waiting: 99,
        daily: { enabled: true, dm: false, hour: 19 },
        name: "Someone",
      }),
    ).toEqual({ seen: [INSTANCE], checks: { [INSTANCE]: 2 }, checkedToday: 1, peerWaiting: 20, daily: { enabled: true, dm: false, hour: 19 } });
    expect(socialFrom({ seen: [], checks: [], daily: null })).toEqual({ seen: [], checks: {}, checkedToday: 0, peerWaiting: 0, daily: null });
    expect(socialFrom(null)).toBeNull();
    expect(socialFrom({ seen: "x" })).toBeNull();
    expect(dailyStateFrom({ enabled: true, dm: "yes" })).toBeNull();
  });
});

describe("SocialPills", () => {
  it("shows how many peers' works wait and opens the peer check", () => {
    const onPeer = jest.fn();
    render(<SocialPills social={social({ peerWaiting: 3 })} daily={daily()} onPeer={onPeer} onBoard={jest.fn()} />);
    const pill = screen.getByRole("button", { name: SOCIAL.peerWaitingLabel(3) });
    expect(pill).toHaveTextContent(SOCIAL.peerWaiting(3));
    fireEvent.click(pill);
    expect(onPeer).toHaveBeenCalledTimes(1);
  });

  it("says a check landed today and opens the board", () => {
    const onBoard = jest.fn();
    render(<SocialPills social={social({ checkedToday: 2 })} daily={daily()} onBoard={onBoard} />);
    fireEvent.click(screen.getByRole("button", { name: SOCIAL.checkedTodayLabel(2) }));
    expect(onBoard).toHaveBeenCalledTimes(1);
  });

  it("shows nothing with nothing to say, or without the peer check", () => {
    const { container } = render(<SocialPills social={social({ peerWaiting: 2 })} daily={daily()} />);
    expect(container).toBeEmptyDOMElement();
    const empty = render(<SocialPills social={null} daily={daily()} onPeer={jest.fn()} onBoard={jest.fn()} />);
    expect(empty.container).toBeEmptyDOMElement();
  });

  it("after arriving from the daily DM, offers one tap to turn it off", () => {
    expect(cameFromDailyDm("?do=today&src=reminder")).toBe(true);
    expect(cameFromDailyDm("?at=board")).toBe(false);
    window.history.pushState({}, "", "/shift/island?do=today&src=reminder");
    const set = jest.fn();
    render(<SocialPills social={social()} daily={daily({ set })} />);
    expect(screen.getByText(SOCIAL.fromDm)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: SOCIAL.fromDmOffLabel }));
    expect(set).toHaveBeenCalledWith(false);
    window.history.pushState({}, "", "/shift/island");
  });

  it("never offers it when the DM is already off or the viewer is staff", () => {
    window.history.pushState({}, "", "/shift/island?src=reminder");
    const off = render(<SocialPills social={social()} daily={daily({ on: false })} />);
    expect(off.container).toBeEmptyDOMElement();
    const staff = render(<SocialPills social={social()} daily={daily({ shown: false })} />);
    expect(staff.container).toBeEmptyDOMElement();
    window.history.pushState({}, "", "/shift/island");
  });
});

describe("useDailyDm", () => {
  function Probe({ state }: { state: Parameters<typeof useDailyDm>[0] }) {
    const d = useDailyDm(state);
    return (
      <button type="button" data-shown={String(d.shown)} onClick={() => d.set(!d.on)}>
        {d.on ? "on" : "off"}
      </button>
    );
  }

  it("is on when never chosen, saves a change and says so", async () => {
    render(<Probe state={{ enabled: true, dm: true, hour: 19 }} />);
    const button = screen.getByRole("button");
    expect(button).toHaveTextContent("on");
    await act(async () => {
      fireEvent.click(button);
    });
    expect(setDailyDm).toHaveBeenCalledWith(false);
    expect(button).toHaveTextContent("off");
    expect(toast.success).toHaveBeenCalledWith(SOCIAL.dailySaved.off);
  });

  it("shows nothing for staff or an older database", () => {
    render(<Probe state={null} />);
    expect(screen.getByRole("button")).toHaveAttribute("data-shown", "false");
  });
});

describe("the quest tile: a mentor saw it", () => {
  const view = (over: Partial<QuestView>): QuestView => ({
    ref: { kind: "main", milestone: 1 },
    kind: "main",
    slug: "m1",
    title: "ฟังเสียงจริง",
    purpose: "",
    examples: null,
    evidence: "",
    reflectionPrompt: "",
    status: "submitted",
    icon: "scroll" as QuestView["icon"],
    mine: null,
    owner: null,
    instanceId: INSTANCE,
    lockedBy: [],
    repeatable: false,
    version: null,
    help: false,
    ...over,
  });

  it("says พี่เลี้ยงเห็นงานแล้ว and the peer checks on the viewer's own waiting quest, never a name", () => {
    render(
      <MentorSeen social={social({ seen: [INSTANCE], checks: { [INSTANCE]: 2 } })}>
        <QuestCard view={view({})} keynote={null} onOpen={jest.fn()} />
      </MentorSeen>,
    );
    expect(screen.getByText(`${SOCIAL.mentorSeen} · ${SOCIAL.peerChecked(2)}`)).toBeInTheDocument();
  });

  it("says nothing on work that is not waiting, on another quest, or without the read", () => {
    const { rerender } = render(
      <MentorSeen social={social({ seen: [INSTANCE] })}>
        <QuestCard view={view({ status: "approved" as QuestView["status"] })} keynote={null} onOpen={jest.fn()} />
      </MentorSeen>,
    );
    expect(screen.queryByText(SOCIAL.mentorSeen)).toBeNull();
    rerender(
      <MentorSeen social={social({ seen: [OTHER] })}>
        <QuestCard view={view({})} keynote={null} onOpen={jest.fn()} />
      </MentorSeen>,
    );
    expect(screen.queryByText(SOCIAL.mentorSeen)).toBeNull();
    rerender(<QuestCard view={view({})} keynote={null} onOpen={jest.fn()} />);
    expect(screen.queryByText(SOCIAL.mentorSeen)).toBeNull();
  });
});

describe("copy", () => {
  it("passes the copy rules: no em dashes, no talking down", () => {
    const strings: [string, string][] = [
      ...Object.entries(SOCIAL).flatMap(([key, value]): [string, string][] =>
        typeof value === "function"
          ? [[key, (value as (n: number) => string)(3)]]
          : typeof value === "string"
            ? [[key, value]]
            : Object.entries(value).map(([k, v]) => [`${key}.${k}`, v as string]),
      ),
    ];
    for (const [where, text] of strings) {
      expect(lintText(text, where, "instagram")).toEqual([]);
      expect([where, /[—–]/.test(text)]).toEqual([where, false]);
    }
  });
});
