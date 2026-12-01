import { render, screen } from "@testing-library/react";

import { DISCORD_OUTCOME_COPY } from "@/components/hackathon/elemental/PaidAccount";
import { PayView } from "@/components/hackathon/elemental/PayView";
import { shownDiscordOutcome, type ElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }), usePathname: () => "/" }));
jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));

const INVITE = "https://discord.example.invalid/invite";
const INVITE_LINK = "หรือเข้าด้วยลิงก์เชิญ";

type Reg = Parameters<typeof PayView>[0]["reg"];

function reg(over: Partial<Reg> = {}): Reg {
  return {
    status: "paid",
    teamName: null,
    memberCount: 1,
    amountBaht: 0,
    memberNicknames: ["มิว"],
    team: null,
    isTeamStarter: false,
    teamPosition: null,
    hasAccount: true,
    discordLinked: true,
    discordJoined: false,
    contactEmailMasked: null,
    ...over,
  };
}

function page(r: Reg, discordOutcome: ElementalDiscordOutcome | null = null) {
  return render(<PayView token="demo" demo reg={r} qrSrc={null} links={{ line: null, discord: INVITE }} discordOutcome={discordOutcome} />);
}

describe("the paid page's Discord line", () => {
  it("shows the stored island conflict on a revisit with no ?discord, and no invite link beside it", () => {
    page(reg({ discordJoined: true, discordConflict: true }));
    expect(screen.getByRole("status")).toHaveTextContent(DISCORD_OUTCOME_COPY.conflict!);
    expect(screen.queryByText(INVITE_LINK)).not.toBeInTheDocument();
  });

  it("an old ?discord=joined link does not hide a stored conflict", () => {
    page(reg({ discordJoined: true, discordConflict: true }), "joined");
    expect(screen.getByRole("status")).toHaveTextContent(DISCORD_OUTCOME_COPY.conflict!);
  });

  it("a stale ?discord=conflict on a sign-up the database says joined shows nothing", () => {
    page(reg({ discordJoined: true, discordConflict: false }), "conflict");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("an unconfirmed island seat ('error') reads as try again or contact staff, with the invite link", () => {
    page(reg(), "error");
    expect(screen.getByRole("status")).toHaveTextContent(DISCORD_OUTCOME_COPY.error!);
    expect(screen.getByText(INVITE_LINK)).toBeInTheDocument();
  });
});

describe("shownDiscordOutcome", () => {
  it("the database wins over the URL", () => {
    expect(shownDiscordOutcome({ discordJoined: true, discordConflict: true }, "joined")).toBe("conflict");
    expect(shownDiscordOutcome({ discordJoined: false, discordConflict: true }, null)).toBe("conflict");
    expect(shownDiscordOutcome({ discordJoined: true, discordConflict: false }, "conflict")).toBeNull();
    // Right after a conflict callback whose record failed: the URL still counts.
    expect(shownDiscordOutcome({ discordJoined: false }, "conflict")).toBe("conflict");
    expect(shownDiscordOutcome({ discordJoined: false }, "error")).toBe("error");
    expect(shownDiscordOutcome({ discordJoined: true }, undefined)).toBeNull();
  });
});
