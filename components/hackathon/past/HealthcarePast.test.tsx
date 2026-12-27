import { fireEvent, render, screen } from "@testing-library/react";

import { HealthcarePast } from "./HealthcarePast";

beforeEach(() => {
  global.IntersectionObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() })) as never;
  global.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() })) as never;
  window.matchMedia = jest.fn(() => ({ matches: false })) as never;
  localStorage.setItem("gallery-lang", "th");
  global.fetch = jest.fn().mockResolvedValue({ ok: true });
});

test("logs the visit and switches language", () => {
  render(<HealthcarePast isLoggedIn={false} />);
  expect(global.fetch).toHaveBeenCalledWith(
    "/api/hackathon/track-view",
    expect.objectContaining({ body: expect.stringContaining('"page_path":"/hackathon/past/healthcare"') }),
  );
  for (const link of screen.getAllByRole("link", { name: "ดูผลงานทั้งหมด" })) {
    expect(link).toHaveAttribute("href", "/hackathon/gallery");
  }
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(screen.getByRole("link", { name: "Browse Products" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Participant Dashboard" })).not.toBeInTheDocument();
});

test("a signed-in participant gets the dashboard link", () => {
  render(<HealthcarePast isLoggedIn />);
  expect(screen.getByRole("link", { name: "แดชบอร์ดผู้เข้าแข่งขัน" })).toHaveAttribute("href", "/hackathon/dashboard");
});

test("the timeline is a plain list for screen readers", () => {
  render(<HealthcarePast isLoggedIn={false} />);
  expect(screen.getByRole("heading", { name: "Event Timeline" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").filter((li) => li.textContent?.includes("Final Pitch"))).toHaveLength(1);
});
