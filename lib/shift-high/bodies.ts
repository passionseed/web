/**
 * The real bodies the SHIFT High journey passes, in the order a ship meets them flying out from
 * Earth. Phobos is a moon of Mars; station 12 is where Voyager is now. Station n sits on body n. The names are shown small under each station's question, as
 * something true a student picks up on the way.
 */
export type BodyId = "earth" | "moon" | "mars" | "phobos" | "jupiter" | "saturn" | "uranus" | "neptune" | "pluto" | "eris" | "sedna" | "interstellar";

export type Body = {
  /** The station on this body, 1 to 12. */
  station: number;
  id: BodyId;
  /** Thai name, as Thai schoolbooks write it. */
  name: string;
  nameEn: string;
  /** Mean radius in km. Voyager's stretch of interstellar space has none. */
  km: number | null;
  /** Drawn with rings that reach this many radii out; moons keep clear of them. */
  rings?: number;
};

export const BODIES: readonly Body[] = [
  { station: 1, id: "earth", name: "โลก", nameEn: "Earth", km: 6371 },
  { station: 2, id: "moon", name: "ดวงจันทร์", nameEn: "Moon", km: 1737 },
  { station: 3, id: "mars", name: "ดาวอังคาร", nameEn: "Mars", km: 3390 },
  { station: 4, id: "phobos", name: "โฟบอส", nameEn: "Phobos", km: 11 },
  { station: 5, id: "jupiter", name: "ดาวพฤหัสบดี", nameEn: "Jupiter", km: 69911 },
  { station: 6, id: "saturn", name: "ดาวเสาร์", nameEn: "Saturn", km: 58232, rings: 1.9 },
  { station: 7, id: "uranus", name: "ดาวยูเรนัส", nameEn: "Uranus", km: 25362 },
  { station: 8, id: "neptune", name: "ดาวเนปจูน", nameEn: "Neptune", km: 24622 },
  { station: 9, id: "pluto", name: "ดาวพลูโต", nameEn: "Pluto", km: 1188 },
  { station: 10, id: "eris", name: "อีริส", nameEn: "Eris", km: 1163 },
  { station: 11, id: "sedna", name: "เซดนา", nameEn: "Sedna", km: 500 },
  { station: 12, id: "interstellar", name: "อวกาศระหว่างดาว", nameEn: "Interstellar", km: null },
];

export function bodyOf(station: number): Body | undefined {
  return BODIES.find((body) => body.station === station);
}

/** The smallest body still takes a thumb: 52 units across. */
export const BODY_MIN_R = 26;
export const BODY_MAX_R = 58;

/**
 * How big a body is drawn. Real sizes span four orders of magnitude, so the scale is logarithmic
 * (Earth 38, Jupiter 58) and clamped so even Phobos can be tapped.
 */
export function bodyRadius(km: number | null): number {
  if (!km) return BODY_MIN_R;
  const r = 38 + 19.2 * (Math.log10(km) - Math.log10(6371));
  return Math.round(Math.min(BODY_MAX_R, Math.max(BODY_MIN_R, r)));
}
