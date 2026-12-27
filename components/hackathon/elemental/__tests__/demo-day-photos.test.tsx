import { render, screen } from "@testing-library/react";

import { DemoDayPhotos } from "../gallery/DemoDayPhotos";
import { DEMO_DAY_PHOTOS, demoDayPhotoUrl } from "../gallery/demo-day-photos";

describe("Demo Day photos", () => {
  it("shows every photo once, with alt text, from the CDN", () => {
    render(<DemoDayPhotos />);
    const images = screen.getAllByRole("img");
    expect(images).toHaveLength(DEMO_DAY_PHOTOS.length);
    for (const img of images) {
      expect(img.getAttribute("alt")).toBeTruthy();
      expect(img.getAttribute("src")).toMatch(/^https:\/\/cdn\.passionseed\.org\//);
    }
  });

  it("keeps ids unique and names both file sizes", () => {
    expect(new Set(DEMO_DAY_PHOTOS.map((p) => p.id)).size).toBe(DEMO_DAY_PHOTOS.length);
    expect(demoDayPhotoUrl("01")).toMatch(/\/01\.webp$/);
    expect(demoDayPhotoUrl("01", "small")).toMatch(/\/01-s\.webp$/);
  });
});
