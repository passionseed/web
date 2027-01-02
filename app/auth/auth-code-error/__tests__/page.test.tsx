import { render, screen } from "@testing-library/react";

import AuthCodeErrorPage from "../page";

jest.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

async function renderPage(params: Record<string, string>) {
  render(await AuthCodeErrorPage({ searchParams: Promise.resolve(params) }));
}

describe("auth code error page", () => {
  it("tells a Discord account without a verified email how to fix it, and keeps the destination", async () => {
    await renderPage({
      error: "server_error",
      error_description: "Error getting user email from external provider",
      next: "/hackathon/elemental/home",
    });
    expect(screen.getByText("บัญชี Discord นี้ยังไม่ได้ยืนยันอีเมล")).toBeInTheDocument();
    expect(screen.queryByText("Server Error")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ลองเข้าสู่ระบบอีกครั้ง" })).toHaveAttribute(
      "href",
      "/login?next=%2Fhackathon%2Felemental%2Fhome",
    );
  });

  it("never retries to an outside destination", async () => {
    await renderPage({ error_code: "provider_email_needs_verification", next: "//evil.invalid" });
    expect(screen.getByRole("link", { name: "ลองเข้าสู่ระบบอีกครั้ง" })).toHaveAttribute("href", "/login");
  });

  it("offers a Discord that belongs to someone else through the switch page, with next", async () => {
    await renderPage({ error_code: "identity_already_exists", next: "/map/1" });
    expect(screen.getByRole("link", { name: "เข้าด้วยบัญชีนั้น" })).toHaveAttribute(
      "href",
      "/login?switch=1&next=%2Fmap%2F1",
    );
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByText("Continue Setup")).not.toBeInTheDocument();
  });

  it.each<Record<string, string>>([
    { error: "profile_fetch_failed", details: "Call 02-000-0000" },
    { error: "server_error", error_description: "Call 02-000-0000" },
  ])("sends any other failure to /login without its words (%p)", async (params) => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(renderPage({ ...params, next: "//evil.invalid" })).rejects.toThrow("REDIRECT /login?reason=failed&next=%2Fme");
  });
});
