import { render, screen } from "@testing-library/react";

import AuthCodeErrorPage from "../page";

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

  it("keeps the generic page for other server errors", async () => {
    await renderPage({ error: "server_error", error_description: "Something else" });
    expect(screen.getByText("Server Error")).toBeInTheDocument();
  });
});
