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

/**
 * Which certificate: taking part, reaching Demo Day (the onsite day), one of
 * the three prizes, or winning the team's element. Same paper, another award
 * line and sentence.
 */
export type CertificateKind = "participation" | "finalist" | "first" | "second" | "third" | "element";
export const CERTIFICATE_KINDS: readonly CertificateKind[] = ["participation", "finalist", "first", "second", "third", "element"];

export function isCertificateKind(v: unknown): v is CertificateKind {
  return typeof v === "string" && (CERTIFICATE_KINDS as readonly string[]).includes(v);
}

/** The certificate's language: Thai, or English with the student's name in Latin letters (Angpao, 2026-12-14). */
export type CertificateLang = "th" | "en";

export function isCertificateLang(v: unknown): v is CertificateLang {
  return v === "th" || v === "en";
}

export type CertificateContent = {
  /** Default: Thai. */
  lang?: CertificateLang;
  /** Default: participation. */
  kind?: CertificateKind;
  name: string;
  teamName: string | null;
  element: ElementKey | null;
  /** A short reference printed small, from the sign-up id (never personal data). */
  serial: string;
  /** The demo: marked ตัวอย่าง / SAMPLE across the whole image. */
  sample?: boolean;
  signer?: CertificateSigner;
  /** The team's page in the public gallery, printed as a QR on the A4. Only once staff approve the project. */
  galleryUrl?: string | null;
};

/** The public gallery page of one approved hand-in. Always the live site: the link is printed. */
export function certificateGalleryUrl(handInId: string): string {
  return `https://passionseed.org/hackathon/elemental/gallery/${handInId}`;
}

/** The layers in the A4's tilt sprite (?layers=1): the photo, the print, then the loose pieces far, mid and near. */
export const CERT_LAYER_COUNT = 5;

/** The demo's QR points at the gallery itself. */
export const CERT_GALLERY_INDEX = "https://passionseed.org/hackathon/elemental/gallery";

/** "4 ถึง 12 ธันวาคม 2569", from the event's dates in facts.ts (Buddhist year). */
export function eventDatesTh(): string {
  const [y, m, startDay] = ELEMENTAL.startDate.split("-").map(Number);
  const endDay = Number(ELEMENTAL.endDate.split("-")[2]);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("th-TH", { month: "long", timeZone: "UTC" });
  return `${startDay} ถึง ${endDay} ${month} ${y + 543}`;
}

/** "4 to 12 December 2026" on the English certificate. */
export function eventDatesEn(): string {
  const [y, m, startDay] = ELEMENTAL.startDate.split("-").map(Number);
  const endDay = Number(ELEMENTAL.endDate.split("-")[2]);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  return `${startDay} to ${endDay} ${month} ${y}`;
}

export function eventDates(lang: CertificateLang = "th"): string {
  return lang === "en" ? eventDatesEn() : eventDatesTh();
}

/** The small fixed lines that change with the language. DRAFT copy. */
export const CERT_TEXT: Record<CertificateLang, { presented: string; organisers: string; sponsors: string; qr: readonly [string, string]; signerTitle: string | null }> = {
  // signerTitle null: the title saved with the signer is already Thai.
  th: { presented: "มอบให้ไว้เพื่อแสดงว่า", organisers: "[ จัดโดย ]", sponsors: "[ ผู้สนับสนุน ]", qr: ["ดูผลงานของทีม", "ในแกลเลอรี"], signerTitle: null },
  en: { presented: "This is to certify that", organisers: "[ ORGANIZED BY ]", sponsors: "[ SPONSORS ]", qr: ["See the project", "in the gallery"], signerTitle: "Director and Co-founder, PassionSeed" },
};

// DRAFT copy, for Big to confirm.
export const CERT_COPY = {
  /** The main line, in English (Angpao, 2026-12-13); the award sits under it. */
  title: "Certificate",
  presentedTh: "มอบให้ไว้เพื่อแสดงว่า",
  eventName: `${ELEMENTAL.series}: ${ELEMENTAL.edition} Hackathon`,
  site: "passionseed.org/hackathon/elemental",
} as const;

/**
 * Per kind: the award line under "Certificate", and the Thai sentence that
 * leads into the event's name (A4, then the shorter one on the story).
 * DRAFT copy, for Big to confirm.
 */
export const CERT_KIND_COPY: Record<CertificateKind, { award: string; prize: boolean; leadTh: string; storyLeadTh: string; leadEn: string }> = {
  participation: { award: "of Participation", prize: false, leadTh: "ได้ร่วมแข่งขันและส่งผลงานใน", storyLeadTh: "ร่วมแข่งขันและส่งผลงานใน", leadEn: "took part and handed in a project in" },
  finalist: { award: "Demo Day Finalist", prize: true, leadTh: "ได้ผ่านเข้ารอบ Demo Day ใน", storyLeadTh: "ผ่านเข้ารอบ Demo Day ใน", leadEn: "reached Demo Day in" },
  first: { award: "1st Place", prize: true, leadTh: "ได้รับรางวัลชนะเลิศใน", storyLeadTh: "รางวัลชนะเลิศใน", leadEn: "won 1st place in" },
  second: { award: "2nd Place", prize: true, leadTh: "ได้รับรางวัลรองชนะเลิศอันดับ 1 ใน", storyLeadTh: "รางวัลรองชนะเลิศอันดับ 1 ใน", leadEn: "won 2nd place in" },
  third: { award: "3rd Place", prize: true, leadTh: "ได้รับรางวัลรองชนะเลิศอันดับ 2 ใน", storyLeadTh: "รางวัลรองชนะเลิศอันดับ 2 ใน", leadEn: "won 3rd place in" },
  // The element's name goes in front of the award and after ธาตุ (or before "element prize"): certificateCopy().
  element: { award: "Element Winner", prize: true, leadTh: "ได้รับรางวัลชนะเลิศประจำธาตุ", storyLeadTh: "รางวัลชนะเลิศประจำธาตุ", leadEn: "won the element prize in" },
};

/** The award line and the two sentences (A4, story) for one certificate, in its language; the element winner's name its element. */
export function certificateCopy(
  kind: CertificateKind = "participation",
  element: ElementKey | null = null,
  lang: CertificateLang = "th",
): { award: string; prize: boolean; body: string; storyBody: string } {
  const k = CERT_KIND_COPY[kind];
  const e = kind === "element" && element ? ELEMENTAL.elements.find((x) => x.key === element) : null;
  const award = e ? `${e.en} ${k.award}` : k.award;
  if (lang === "en") {
    const body = `${e ? `won the ${e.en} element prize in` : k.leadEn} ${CERT_COPY.eventName}`;
    return { award, prize: k.prize, body, storyBody: body };
  }
  const lead = (th: string) => (kind === "element" ? `${th}${e ? e.th : ""}ใน` : th);
  return { award, prize: k.prize, body: `${lead(k.leadTh)} ${CERT_COPY.eventName}`, storyBody: `${lead(k.storyLeadTh)} ${CERT_COPY.eventName}` };
}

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
  elementalDark: "/hackathon/elemental/press/elemental-hackathon-logo-dark.png",
  passionseedDark: "/hackathon/elemental/press/passionseed-wordmark-dark.png",
  /** The seed mark and the wordmark, for the paper. */
  passionseedLockup: "/hackathon/elemental/press/passionseed-lockup-dark.png",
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

/**
 * Each element's place, whole (the frame its video opens on), at print
 * size: public/hackathon/poster/elemental/bg, credits in
 * public/hackathon/elemental/media/README.md. `focus` is where the crop sits
 * along the cut axis (0 left or top, 1 right or bottom).
 */
export const CERT_PHOTOS: Record<ElementKey, { file: string; focus: number }> = {
  water: { file: "/hackathon/poster/elemental/bg/river-joana-abreu-unsplash.jpg", focus: 0.45 },
  earth: { file: "/hackathon/poster/elemental/bg/terraces-rawpixel-3288128.jpg", focus: 0.45 },
  air: { file: "/hackathon/poster/elemental/bg/air-lamar-valley-nps.jpg", focus: 0.45 },
  fire: { file: "/hackathon/poster/elemental/bg/fire-bismarck-meadow-commons.jpg", focus: 0.45 },
  aether: { file: "/hackathon/poster/elemental/bg/powerlines-rawpixel-3340500.jpg", focus: 0.45 },
};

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

/** "ทีม X" (English: "Team X"), without doubling a name that already starts with ทีม or Team. */
export function teamLine(name: string, lang: CertificateLang = "th"): string {
  return /^(ทีม|team\b)/i.test(name) ? name : `${lang === "en" ? "Team" : "ทีม"} ${name}`;
}

/** "EL26-7F3A9C": six hex characters of a hash of the sign-up id. */
export function certificateSerial(hashHex: string): string {
  return `EL26-${hashHex.slice(0, 6).toUpperCase()}`;
}

export function certificateFilename(format: CertificateFormat, lang: CertificateLang = "th"): string {
  const en = lang === "en" ? "-en" : "";
  if (format === "pdf") return `elemental-certificate${en}.pdf`;
  return format === "story" ? `elemental-certificate-story${en}.png` : `elemental-certificate${en}.png`;
}

/** The moving IG story the student makes on their phone: an MP4 for Instagram, a GIF for chats. */
export function certificateMotionFilename(kind: "mp4" | "gif", lang: CertificateLang = "th"): string {
  return `elemental-certificate-story${lang === "en" ? "-en" : ""}.${kind}`;
}

export const CERTIFICATE_CONTENT_TYPE: Record<CertificateFormat, string> = {
  story: "image/png",
  print: "image/png",
  pdf: "application/pdf",
};
