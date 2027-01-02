import { render, screen } from "@testing-library/react";

import { PortfolioView } from "@/components/profile/portfolio/PortfolioView";
import { getPublicPortfolio } from "../portfolio";

jest.mock("@/utils/supabase/client", () => ({ createClient: () => ({}) }));
jest.mock("@/components/profile/portfolio/PortfolioEditor", () => ({
  PortfolioEditor: () => null,
}));
jest.mock("@/components/profile/portfolio/OwnerProjectsSection", () => ({
  OwnerProjectsSection: () => null,
  ProjectsLayout: () => null,
}));

const ID = "1a2b3c4d-0000-4000-8000-00000abc123f";
const facts = { email: "madeup.mail@example.com", is_onboarded: false };

const client = (profile: object) =>
  ({
    rpc: jest.fn().mockResolvedValue({
      data: {
        profile: { user_id: ID, username: "madeup.mail", full_name: null, handle: null, ...profile },
        pathlab: [],
        projectseed: [],
      },
      error: null,
    }),
  }) as never;

it("treats a generated username address as not found", async () => {
  expect(await getPublicPortfolio(client({}), "madeup.mail", async () => facts)).toBeNull();
});

it("treats it as not found when the check itself fails", async () => {
  expect(await getPublicPortfolio(client({}), "madeup.mail", async () => null)).toBeNull();
});

it("opens by a picked username, and after onboarding", async () => {
  const picked = await getPublicPortfolio(
    client({ username: "rocketfox" }), "rocketfox", async () => facts);
  expect(picked?.identity.username).toBe("rocketfox");

  const onboarded = await getPublicPortfolio(
    client({}), "madeup.mail", async () => ({ ...facts, is_onboarded: true }));
  expect(onboarded?.identity.username).toBe("madeup.mail");
});

it("opens by a typed handle without giving the generated username away", async () => {
  const portfolio = await getPublicPortfolio(
    client({ handle: "my-work" }), "my-work", async () => facts);
  expect(JSON.stringify(portfolio)).not.toContain("madeup.mail");

  render(<PortfolioView portfolio={portfolio!} isOwner={false} />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("สมาชิก bc123f");
  expect(screen.getByText("@my-work")).toBeTruthy();
});

it("is not found through the username when the owner has another handle", async () => {
  expect(
    await getPublicPortfolio(client({ handle: "my-work" }), "madeup.mail", async () => facts),
  ).toBeNull();
});
