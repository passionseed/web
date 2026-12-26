import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";

import PortalPage from "./page";
import { loadMeFacts } from "@/lib/me/load";
import type { TeamFacts } from "@/lib/me/high";
import { NO_FACTS } from "@/lib/me/programs";
import { loadPersistedMyPathResult } from "@/lib/my-path/server-read";
import { buildMyPathSummary } from "@/lib/my-path/summary";
import { loadFeaturedRadars } from "@/lib/radar/featured";

jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
jest.mock("@/app/shift-high/team/actions", () => ({}));
jest.mock("next/font/google", () => new Proxy({}, { get: () => () => ({ variable: "font" }) }));

const getUser = jest.fn();

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn().mockImplementation(() => Promise.resolve({ auth: { getUser } })),
}));
jest.mock("@/components/site/SiteChrome", () => ({ SiteChrome: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
jest.mock("@/lib/me/load", () => ({ loadMeFacts: jest.fn() }));
jest.mock("@/lib/radar/featured", () => ({ loadFeaturedRadars: jest.fn() }));
jest.mock("@/lib/my-path/server-read", () => ({ loadPersistedMyPathResult: jest.fn() }));
jest.mock("@/lib/my-path/summary", () => ({ buildMyPathSummary: jest.fn() }));
jest.mock("@/components/my-path/MyPathSummaryCard", () => ({
  MyPathSummaryCard: ({ summary }: { summary: { plan: { headline: string } } }) => <section>Saved plan: {summary.plan.headline}</section>,
}));

const cyber = { slug: "cybersecurity", nameTh: "ความปลอดภัยไซเบอร์", taglineTh: null, emoji: "🛡️", playable: true, href: "/radar/cybersecurity" };

const TEAM: TeamFacts = {
  team: { id: "t", name: "A", project: null, whiteboardId: "wb", station: 3, dangerSince: null, dangerNote: null, inviteToken: "i", createdAt: "2027-01-04T20:00:00+07:00" },
  shipSeed: 1,
  viewerId: "user-a",
  people: ["user-a", "user-b"].map((id) => ({ id, name: id, avatarUrl: null, joinedAt: "2027-01-04T20:00:00+07:00" })),
  answers: [],
  sentBackElement: null,
  boardEdits: [],
  discord: null,
};

const factsAre = (facts: object) => (loadMeFacts as jest.Mock).mockResolvedValue({ ...NO_FACTS, ...facts });

beforeEach(() => {
  getUser.mockResolvedValue({ data: { user: { id: "user-a", email: "a@example.com" } } });
  factsAre({ high: TEAM });
  (loadFeaturedRadars as jest.Mock).mockResolvedValue([cyber]);
  (loadPersistedMyPathResult as jest.Mock).mockResolvedValue({ status: "ready", state: null });
  (buildMyPathSummary as jest.Mock).mockReturnValue(null);
});

test("sends a signed-out visitor to login", async () => {
  getUser.mockResolvedValue({ data: { user: null } });

  await expect(PortalPage()).rejects.toThrow("NEXT_REDIRECT");
  expect(redirect).toHaveBeenCalledWith("/login");
});

test("a student sees the team, this week's one thing and the board to do it on", async () => {
  render(await PortalPage());

  expect(screen.getByRole("heading", { level: 1, name: "SHIFT High · A" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "เปิดไวท์บอร์ดทีม" })).toHaveAttribute("href", "/whiteboard/wb");
  expect(screen.queryByText("ของของคุณ")).not.toBeInTheDocument();
});

test("with no program: one career to start with, the others below, and which account this is", async () => {
  factsAre({});
  (loadFeaturedRadars as jest.Mock).mockResolvedValue([cyber, { ...cyber, slug: "b", nameTh: "อาชีพสอง", href: "/radar/b" }]);
  render(await PortalPage());

  expect(screen.getByRole("heading", { level: 1, name: cyber.nameTh })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "เล่นด่านแรก" })).toHaveAttribute("href", cyber.href);
  expect(screen.getByRole("link", { name: /อาชีพสอง/ })).toHaveAttribute("href", "/radar/b");
  expect(screen.getByText(/a@example\.com/)).toBeInTheDocument();
});

test("with no program and no career to show, making a plan leads", async () => {
  factsAre({});
  (loadFeaturedRadars as jest.Mock).mockResolvedValue([]);
  render(await PortalPage());

  expect(screen.getByRole("link", { name: "ทำแผนของตัวเอง" })).toHaveAttribute("href", "/plan");
});

test("when programs can't be read, it says so and offers a reload", async () => {
  factsAre({ incomplete: true });
  render(await PortalPage());

  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("เปิดข้อมูลโปรแกรมของคุณไม่ได้");
  expect(screen.getByRole("link", { name: "ลองใหม่" })).toHaveAttribute("href", "/me");
});

test("shows the plan saved from /plan at #my-path, which /plan promises", async () => {
  (loadPersistedMyPathResult as jest.Mock).mockResolvedValue({
    status: "ready",
    state: { hasPersistedPath: true, draft: { answers: {}, possibilities: [] }, evidence: [] },
  });
  (buildMyPathSummary as jest.Mock).mockReturnValue({ plan: { headline: "แผน 4 เดือน" } });
  const { container } = render(await PortalPage());

  expect(container.querySelector("#my-path")).toHaveTextContent("Saved plan: แผน 4 เดือน");
});

test("shows no plan when nothing was saved, or it can't be read", async () => {
  render(await PortalPage());
  expect(screen.queryByText(/Saved plan/)).not.toBeInTheDocument();

  (loadPersistedMyPathResult as jest.Mock).mockRejectedValue(new Error("db down"));
  jest.spyOn(console, "error").mockImplementation(() => {});
  render(await PortalPage());
  expect(screen.queryByText(/Saved plan/)).not.toBeInTheDocument();
});
