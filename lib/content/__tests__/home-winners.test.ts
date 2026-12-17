import { existsSync } from "node:fs";
import { join } from "node:path";

import { DEMO_DAY_PHOTOS } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { HOME_PHOTO_IDS, HOME_WINNERS, pickHomeGallery, winnerImage } from "../home-winners";

describe("pickHomeGallery", () => {
  it("drops a winner whose gallery entry was taken down", () => {
    const [gone, ...rest] = HOME_WINNERS;
    const gallery = pickHomeGallery([...rest.map((w) => w.id), "another-project"]);
    expect(gallery.winners).toEqual(rest);
    expect(gallery.winners).not.toContain(gone);
    expect(gallery.total).toBe(rest.length + 1);
  });

  it("keeps the winners, without a count, when the database is out of reach", () => {
    expect(pickHomeGallery(null)).toEqual({ winners: HOME_WINNERS, total: null });
  });

  it("shows no winners when nothing is published", () => {
    expect(pickHomeGallery([])).toEqual({ winners: [], total: null });
  });
});

describe("HOME_WINNERS", () => {
  it("has a picture for each of the 8 prizes", () => {
    expect(HOME_WINNERS).toHaveLength(8);
    expect(new Set(HOME_WINNERS.map((w) => w.prize)).size).toBe(8);
    for (const w of HOME_WINNERS) expect(existsSync(join(process.cwd(), "public", winnerImage(w)))).toBe(true);
  });

  it("only uses Demo Day photos that are on the gallery page", () => {
    const published = DEMO_DAY_PHOTOS.map((p) => p.id);
    expect(published).toEqual(expect.arrayContaining([...HOME_PHOTO_IDS]));
  });
});
