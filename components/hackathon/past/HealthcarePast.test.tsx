import { fireEvent, render, screen } from "@testing-library/react";

import { HealthcarePast } from "./HealthcarePast";

beforeEach(() => {
  localStorage.setItem("gallery-lang", "th");
  global.fetch = jest.fn().mockResolvedValue({ ok: true });
});

test("logs the visit and switches language", () => {
  render(<HealthcarePast isLoggedIn={false} />);
  expect(global.fetch).toHaveBeenCalledWith(
    "/api/hackathon/track-view",
    expect.objectContaining({ body: expect.stringContaining('"page_path":"/hackathon/past/healthcare"') }),
  );
  expect(screen.getByRole("link", { name: "ดูผลงานทั้งหมด" })).toHaveAttribute("href", "/hackathon/gallery");
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(screen.getByRole("link", { name: "Browse Products" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Participant Dashboard" })).not.toBeInTheDocument();
});

test("a signed-in participant gets the dashboard link", () => {
  render(<HealthcarePast isLoggedIn />);
  expect(screen.getByRole("link", { name: "แดชบอร์ดผู้เข้าแข่งขัน" })).toHaveAttribute("href", "/hackathon/dashboard");
});
