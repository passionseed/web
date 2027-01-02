import BoardPage from "./board/page";
import Page from "./page";

jest.mock("@/components/shift/high/fonts", () => ({ highAnuphan: { variable: "" } }));
jest.mock("@/components/shift/high/stops/StopsMap", () => ({ StopsMap: () => null }));
jest.mock("@/components/shift/high/stops/StopBoard", () => ({ StopBoard: () => null }));
jest.mock("@/components/site/SiteChrome", () => ({ SiteChrome: () => null }));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

describe.each([
  ["/shift-high/map/seven", Page],
  ["/shift-high/map/seven/board", BoardPage],
])("%s", (_path, page) => {
  const open = () => page({ searchParams: Promise.resolve({}) });
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });
  const on = (vars: Record<string, string>) => {
    process.env = { ...env, VERCEL_ENV: undefined, NODE_ENV: "production", ...vars } as NodeJS.ProcessEnv;
  };

  it.each([
    ["production", { VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://www.passionseed.org" }],
    ["staging", { NEXT_PUBLIC_SITE_URL: "https://staging.passionseed.org" }],
    ["an unknown host", { NEXT_PUBLIC_SITE_URL: "" }],
  ])("is not found on %s", async (_name, vars) => {
    on(vars);
    await expect(open()).rejects.toThrow("NOT_FOUND");
  });

  it("opens on a pull request preview", async () => {
    on({ NEXT_PUBLIC_SITE_URL: "https://pr-900.passionseed.org" });
    await expect(open()).resolves.toBeTruthy();
  });
});
