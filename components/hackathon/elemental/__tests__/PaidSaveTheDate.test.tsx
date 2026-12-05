import { render, screen, within } from "@testing-library/react";

import { CONNECT_DISCORD_LABEL } from "../ConnectDiscord";
import { openingLongTh } from "../elemental-faq";
import { PayView, type PayViewProps } from "../PayView";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }), usePathname: () => "/" }));
jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));

const reg: PayViewProps["reg"] = {
  status: "paid",
  teamName: null,
  memberCount: 1,
  amountBaht: 199,
  memberNicknames: ["มิว"],
  team: null,
  isTeamStarter: false,
  teamPosition: null,
  hasAccount: true,
  discordLinked: true,
  discordJoined: true,
  contactEmailMasked: "mi•••@gmail.com",
};

function renderPaid(r: Partial<PayViewProps["reg"]>, beforeKickoff: boolean) {
  return render(
    <PayView token="demo" demo reg={{ ...reg, ...r }} qrSrc={null} links={{ line: null, discord: null }} beforeKickoff={beforeKickoff} />,
  );
}

const card = () => screen.getByRole("heading", { name: `เปิดงานบน Discord ${openingLongTh()} น.` }).closest("section")!;

describe("the paid page before kickoff (Big, 2026-12-01)", () => {
  it("saves the date, with no second Discord button when everything is linked", () => {
    renderPaid({}, true);
    expect(within(card()).queryByRole("button")).toBeNull();
    expect(screen.queryByText("ส่งผลงาน")).toBeNull();
  });

  it("adds the Discord connect step when the account has no Discord yet", () => {
    renderPaid({ discordLinked: false, discordJoined: false }, true);
    expect(within(card()).getByRole("button", { name: CONNECT_DISCORD_LABEL })).toBeInTheDocument();
  });

  it("leaves the connect step to the account card when there is no account yet", () => {
    renderPaid({ hasAccount: false, discordLinked: false, discordJoined: false }, true);
    expect(within(card()).queryByRole("button")).toBeNull();
    expect(screen.getAllByRole("button", { name: CONNECT_DISCORD_LABEL })).toHaveLength(1);
  });

  it("is gone from kickoff on", () => {
    renderPaid({}, false);
    expect(screen.queryByRole("heading", { name: /เปิดงานบน Discord/ })).toBeNull();
  });
});
