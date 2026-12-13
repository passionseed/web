import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * What the Elemental certificate says (HAC-128). Client-safe: the page, the
 * image routes and the tests read it.
 *
 * Privacy (participants are minors, Big, 2026-12-13): the certificate shows
 * only the name the student typed or confirmed, the team name and the
 * element. No school, contact, photo or project details.
 *
 * DRAFT copy: the wording below waits for Big's OK.
 */

export type CertificateFormat = "story" | "print" | "pdf";
export const CERTIFICATE_FORMATS: readonly CertificateFormat[] = ["story", "print", "pdf"];

export function isCertificateFormat(v: string): v is CertificateFormat {
  return (CERTIFICATE_FORMATS as readonly string[]).includes(v);
}

export type CertificateContent = {
  name: string;
  teamName: string | null;
  element: ElementKey | null;
  /** A short reference printed small, from the sign-up id (never personal data). */
  serial: string;
  /** The demo: marked ตัวอย่าง / SAMPLE across the whole image. */
  sample?: boolean;
  signer?: CertificateSigner;
};

/** "4 ถึง 12 ธันวาคม 2569", from the event's dates in facts.ts (Buddhist year). */
export function eventDatesTh(): string {
  const [y, m, startDay] = ELEMENTAL.startDate.split("-").map(Number);
  const endDay = Number(ELEMENTAL.endDate.split("-")[2]);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("th-TH", { month: "long", timeZone: "UTC" });
  return `${startDay} ถึง ${endDay} ${month} ${y + 543}`;
}

// DRAFT copy, for Big to confirm.
export const CERT_COPY = {
  titleTh: "เกียรติบัตร",
  titleEn: "Certificate of Participation",
  presentedTh: "มอบให้ไว้เพื่อแสดงว่า",
  bodyTh: `ได้ร่วมแข่งขันและส่งผลงานใน ${ELEMENTAL.series}: ${ELEMENTAL.edition} Hackathon`,
  bodyLeadTh: "ได้ร่วมแข่งขันและส่งผลงานใน",
  eventName: `${ELEMENTAL.series}: ${ELEMENTAL.edition} Hackathon`,
  storyKicker: "เกียรติบัตร",
  storyBodyTh: "ร่วมแข่งขันและส่งผลงานใน",
  site: "passionseed.org/hackathon/elemental",
} as const;

/**
 * Who signs: the signer, title and signature Big set for the Demo Day letters
 * (admin, Demo Day page; private storage), read when a certificate is drawn.
 * The signature image never ships in this public repo, and the public demo
 * never draws it: anyone can type any name there.
 */
export type CertificateSigner = { name: string; title: string; signature?: Uint8Array | null };

/** What the letters record when nothing is set: Big signs as co-founder. */
export const CERT_SIGNER_FALLBACK: CertificateSigner = { name: "Bunyasit Fang", title: "กรรมการและผู้ร่วมก่อตั้ง PassionSeed" };

/**
 * The logos on the certificate's paper band. Organisers: PassionSeed and The
 * Next Decade. No CSII: the share posters leave it out until CSII approves
 * (Big, 2026-11-28) and no approval is on record. Sponsors: those with a logo
 * file on the press page (Big, 2026-12-11), trimmed where a trim exists.
 */
export const CERT_LOGOS = {
  elementalLight: "/hackathon/elemental/press/elemental-hackathon-logo-light.png",
  passionseedDark: "/hackathon/elemental/press/passionseed-wordmark-dark.png",
  passionseedLight: "/hackathon/elemental/press/passionseed-wordmark-light.png",
  nextDecadeDark: "/hackathon/elemental/press/the-next-decade-dark.png",
  nextDecadeLight: "/hackathon/elemental/press/the-next-decade-light.png",
} as const;

export const CERT_SPONSOR_LOGOS: readonly string[] = [
  "/hackathon/elemental/sponsor/airgradient-blue.svg",
  "/hackathon/elemental/sponsor/gepp-trim.png",
  "/hackathon/elemental/sponsor/yintian-trim.png",
  "/hackathon/elemental/sponsor/dhas-trim.png",
  "/hackathon/elemental/sponsor/delalita-trim.png",
  "/hackathon/elemental/sponsor/cocori-trim.png",
  "/hackathon/elemental/sponsor/ai-kid-school-trim.png",
  "/hackathon/elemental/sponsor/rdcw-slip-verify-trim.png",
];

/** The orb's four quarters (the quad key art), each a tile holding one quarter of the circle. */
export const CERT_ORB_TILES = [
  { key: "air", src: "/hackathon/poster/elemental/quad/air.png" },
  { key: "fire", src: "/hackathon/poster/elemental/quad/fire.png" },
  { key: "water", src: "/hackathon/poster/elemental/quad/water.png" },
  { key: "earth", src: "/hackathon/poster/elemental/quad/earth.png" },
] as const;

/** Letters, marks, digits, punctuation and spaces only: emoji and symbols the fonts can't draw are dropped. */
export function printable(text: string, max: number): string {
  const clean = text
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}\p{P}\p{Zs}+&@#]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const chars = [...clean];
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : clean;
}

/** "ทีม X", without doubling a name that already starts with ทีม or Team. */
export function teamLine(name: string): string {
  return /^(ทีม|team\b)/i.test(name) ? name : `ทีม ${name}`;
}

/** "EL26-7F3A9C": six hex characters of a hash of the sign-up id. */
export function certificateSerial(hashHex: string): string {
  return `EL26-${hashHex.slice(0, 6).toUpperCase()}`;
}

export function certificateFilename(format: CertificateFormat): string {
  if (format === "pdf") return "elemental-certificate.pdf";
  return format === "story" ? "elemental-certificate-story.png" : "elemental-certificate.png";
}

export const CERTIFICATE_CONTENT_TYPE: Record<CertificateFormat, string> = {
  story: "image/png",
  print: "image/png",
  pdf: "application/pdf",
};
