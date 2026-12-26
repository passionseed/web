import Layout from "./layout";

jest.mock("@/components/shift/high/loop/LoopProvider", () => ({ LoopProvider: () => null }));
jest.mock("@/components/shift/high/loop/LoopShell", () => ({ LoopShell: () => null }));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

describe("/shift-high/loop", () => {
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
  ])("is not found on %s", (_name, vars) => {
    on(vars);
    expect(() => Layout({ children: null })).toThrow("NOT_FOUND");
  });

  it("opens on a pull request preview", () => {
    on({ NEXT_PUBLIC_SITE_URL: "https://pr-900.passionseed.org" });
    expect(Layout({ children: null })).toBeTruthy();
  });
});
