import { DEMO_DAY_PHOTOS, type DemoDayPhoto } from "@/components/hackathon/elemental/gallery/demo-day-photos";
import { ELEMENT_CHAPTERS, type ElementKey } from "@/components/hackathon/elemental/media";

/**
 * The 8 prize teams of the Elemental Hackathon, for the home page's TV.
 * Prizes and teams: company-brain elemental-results.md (2026-12-14). Project
 * names and what each one does come from the team's own public page in the
 * gallery, shortened. Team and project names only: students are minors.
 *
 * The pictures are small copies of covers (for Compul, two screenshots) that
 * are public on the same gallery page. None shows a student. To take a team
 * down, hide its gallery entry in /admin/hackathon/hand-ins: the home page drops
 * it at once (lib/supabase/home-gallery.ts). Then delete its line and picture here.
 */
export interface HomeWinner {
  /** The gallery entry: /hackathon/elemental/gallery/<id>. */
  id: string;
  /** File name in public/home/winners. */
  image: string;
  /** What the TV's channel key says. */
  key: string;
  prize: string;
  element: ElementKey;
  project: string;
  team: string;
  /** What it does, in one line. */
  what: string;
}

export const HOME_WINNERS: readonly HomeWinner[] = [
  {
    id: "41127039-048a-4599-b680-0dd24436d9bc",
    image: "primadon",
    key: "ที่ 1",
    prize: "รางวัลที่ 1",
    element: "air",
    project: "แต้มสู้ฝุ่น",
    team: "Primadon",
    what: "ขึ้นรถไฟฟ้า เดิน หรือปั่น แล้วได้แต้มใน LINE",
  },
  {
    id: "4091bfd2-9368-4149-8e89-9781db943ee9",
    image: "nambahwon",
    key: "ที่ 2",
    prize: "รางวัลที่ 2",
    element: "aether",
    project: "ล้างฟีดให้แม่",
    team: "NambahWon",
    what: "ช่วยพ่อแม่ล้างโฆษณาหลอกออกจากฟีดใน 15 นาที",
  },
  {
    id: "fbf4bebf-945b-496b-aa1a-d9e0de4794dc",
    image: "watthudip",
    key: "ที่ 3",
    prize: "รางวัลที่ 3",
    element: "aether",
    project: "รู้ทันก่อนโอน",
    team: "วัตถุดิปทำลาบ",
    what: "ซ้อมรับสายมิจฉาชีพกับ AI ก่อนเจอของจริง",
  },
  {
    id: "30f29c28-1465-4635-bcbb-11d1514adeeb",
    image: "soilma",
    key: "ดิน",
    prize: "รางวัลธาตุดิน",
    element: "earth",
    project: "Soilma Din",
    team: "เอาจริงจนปวดตด",
    what: "เช็กความเสี่ยงดินปนเปื้อนก่อนซื้อที่ดิน",
  },
  {
    id: "4f6403bc-ca35-4d7b-a3b4-b4f77235bf87",
    image: "raishare",
    key: "ไฟ",
    prize: "รางวัลธาตุไฟ",
    element: "fire",
    project: "ไร่แชร์ (RAI-SHARE)",
    team: "เมนิเฟส",
    what: "เช่ายืมเครื่องจักรการเกษตร จะได้ไม่ต้องเผาไร่",
  },
  {
    id: "fa73fd07-3afd-4eeb-94d9-289ddb22fc7b",
    image: "watertrack",
    key: "น้ำ",
    prize: "รางวัลธาตุน้ำ",
    element: "water",
    project: "Water Track",
    team: "มานอนอ้วน",
    what: "รู้ก่อนว่าน้ำที่มีสารหนูจะถึงจุดสูบน้ำประปาเมื่อไร",
  },
  {
    id: "cc5e018d-275a-4dc5-8de3-e407ab8ab53a",
    image: "compul",
    key: "ลม",
    prize: "รางวัลธาตุลม",
    element: "air",
    project: "ห้องหายใจ",
    team: "Compul",
    what: "หาว่าที่จามในห้องตัวเอง เป็นเพราะอะไร",
  },
  {
    id: "cd76c3b0-cd4c-450f-b26f-2ba15009711d",
    image: "lungsure",
    key: "อีเธอร์",
    prize: "รางวัลธาตุอีเธอร์",
    element: "aether",
    project: "ลุงชัวร์ เช็กข่าว",
    team: "ลือวิแสด",
    what: "ส่งข่าวให้ลุงเช็กใน LINE ก่อนแชร์ต่อ",
  },
];

export const GALLERY_PATH = "/hackathon/elemental/gallery";

export function winnerImage(winner: HomeWinner): string {
  return `/home/winners/${winner.image}.webp`;
}

export function winnerHref(winner: HomeWinner): string {
  return `${GALLERY_PATH}/${winner.id}`;
}

/** The element's colour, as the gallery shows it. */
export function winnerColor(winner: HomeWinner): string {
  return ELEMENT_CHAPTERS.find((c) => c.key === winner.element)?.color ?? "#f2ead9";
}

/**
 * Demo Day photos on the home page, by their id in demo-day-photos.ts. A
 * photo removed there (a parent changed their mind) disappears here too.
 */
export const HOME_PHOTO_IDS: readonly string[] = ["01", "02", "05", "08", "07", "11", "09", "12"];

/** Which part of a photo stays in view when it is cropped (CSS object-position). */
export interface HeroFocus {
  phone: string;
  wide: string;
}

/**
 * Photos that can fill the first screen, best first, each with the team in it
 * (HomeWinner.image). First is a student on the mic with the product behind
 * them, which says what this place is with no words.
 */
const HERO_SHOTS = [
  { photo: "05", winner: "lungsure", focus: { phone: "74% 0", wide: "50% 0" } },
  { photo: "07", winner: "watthudip", focus: { phone: "96% 0", wide: "100% 12%" } },
];

/** The first hero photo whose photo and project are both still public. */
export function pickHeroShot(
  winners: readonly HomeWinner[],
  photos: readonly DemoDayPhoto[] = DEMO_DAY_PHOTOS,
): { photo: DemoDayPhoto; focus: HeroFocus } | null {
  for (const shot of HERO_SHOTS) {
    const photo = photos.find((p) => p.id === shot.photo);
    if (photo && winners.some((w) => w.image === shot.winner)) return { photo, focus: shot.focus };
  }
  return null;
}

export interface HomeGallery {
  winners: readonly HomeWinner[];
  /** Every project in the public gallery, or null when it couldn't be counted. */
  total: number | null;
}

/** The winners still in the public gallery, given every published id. */
export function pickHomeGallery(ids: readonly string[]): HomeGallery {
  const published = new Set(ids);
  return { winners: HOME_WINNERS.filter((w) => published.has(w.id)), total: published.size || null };
}
