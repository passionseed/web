import { existsSync } from "node:fs";
import { join } from "node:path";

import { DEMO_DAY_PHOTOS } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { HOME_PHOTO_IDS, HOME_WINNERS, pickHeroShot, pickHomeGallery, winnerImage } from "../home-winners";

describe("pickHomeGallery", () => {
  it("drops a winner whose gallery entry was taken down", () => {
    const [gone, ...rest] = HOME_WINNERS;
    const gallery = pickHomeGallery([...rest.map((w) => w.id), "another-project"]);
    expect(gallery.winners).toEqual(rest);
    expect(gallery.winners).not.toContain(gone);
    expect(gallery.total).toBe(rest.length + 1);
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

describe("pickHeroShot", () => {
  it("shows the team holding its own project", () => {
    expect(pickHeroShot(HOME_WINNERS)).toMatchObject({ photo: { id: "07" }, winner: { image: "watthudip" } });
  });

  it("moves on when the photo or the project was taken down", () => {
    expect(pickHeroShot(HOME_WINNERS, DEMO_DAY_PHOTOS.filter((p) => p.id !== "07"))?.photo.id).toBe("05");
    expect(pickHeroShot(HOME_WINNERS.filter((w) => w.image !== "watthudip"))?.photo.id).toBe("05");
    expect(pickHeroShot([])).toBeNull();
  });
});
