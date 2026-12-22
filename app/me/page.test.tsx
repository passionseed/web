import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";

import PortalPage from "./page";
import { loadMeFacts } from "@/lib/me/load";
import { NO_FACTS } from "@/lib/me/programs";
import { loadPersistedMyPathResult } from "@/lib/my-path/server-read";
import { buildMyPathSummary } from "@/lib/my-path/summary";
import { loadFeaturedRadars } from "@/lib/radar/featured";

jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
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

const TEAM = { name: "A", station: 3, boardId: null, shipSeed: 1, danger: false, answer: "none", finished: false };
const cyber = { slug: "cybersecurity", nameTh: "ความปลอดภัยไซเบอร์", taglineTh: null, emoji: "🛡️", playable: true, href: "/radar/cybersecurity" };

const factsAre = (facts: object) => (loadMeFacts as jest.Mock).mockResolvedValue({ ...NO_FACTS, ...facts });

beforeEach(() => {
  getUser.mockResolvedValue({ data: { user: { id: "user-a", email: "a@example.com" } } });
  factsAre({ highTeam: TEAM });
  (loadFeaturedRadars as jest.Mock).mockResolvedValue([cyber]);
  (loadPersistedMyPathResult as jest.Mock).mockResolvedValue({ status: "ready", state: null });
  (buildMyPathSummary as jest.Mock).mockReturnValue(null);
});

test("sends a signed-out visitor to login", async () => {
  getUser.mockResolvedValue({ data: { user: null } });

  await expect(PortalPage()).rejects.toThrow("NEXT_REDIRECT");
  expect(redirect).toHaveBeenCalledWith("/login");
});

test("names the program and gives one main button, with no way to the Island", async () => {
  const { container } = render(await PortalPage());

  expect(screen.getByRole("heading", { level: 1, name: "คุณอยู่ใน SHIFT High" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "ไปหน้าทีม" })).toHaveAttribute("href", "/shift-high/team");
  expect(container.querySelector('[href*="island"]')).toBeNull();
  expect(screen.queryByRole("heading", { name: "ลองส่องอาชีพ" })).not.toBeInTheDocument();
});

test("with no program, says which account this is and offers careers to look at", async () => {
  factsAre({});
  render(await PortalPage());

  expect(screen.getByText(/a@example\.com/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /ความปลอดภัยไซเบอร์/ })).toHaveAttribute("href", "/radar/cybersecurity");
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
