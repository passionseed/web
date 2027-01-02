import { render, screen } from "@testing-library/react";

import MeDemoPage from "./page";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { ME_DEMO_CASES } from "@/lib/me/demo";

jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
jest.mock("@/app/shift-high/team/actions", () => ({}));
jest.mock("@/app/me/actions", () => ({ saveGrade: jest.fn() }));
jest.mock("next/font/google", () => new Proxy({}, { get: () => () => ({ variable: "font" }) }));
jest.mock("@/components/site/SiteFooter", () => ({ SiteFooter: () => null }));
jest.mock("@/lib/hackathon/elemental/demo-gate", () => ({ demoPagesAllowed: jest.fn() }));

const open = async (key?: string) => render(await MeDemoPage({ searchParams: Promise.resolve({ case: key }) }));

test("is a 404 where demo pages are off (production, staging)", async () => {
  (demoPagesAllowed as jest.Mock).mockReturnValue(false);
  await expect(open("team")).rejects.toThrow("NEXT_NOT_FOUND");
});

test.each(Object.keys(ME_DEMO_CASES))("%s draws one title", async (key) => {
  (demoPagesAllowed as jest.Mock).mockReturnValue(true);
  await open(key);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});
