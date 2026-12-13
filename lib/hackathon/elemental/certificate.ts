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
 * DRAFT copy: the wording below waits for Big's OK. The signatories are
 * unknown and print as an obvious placeholder until Big names them.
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
  storyKicker: "เกียรติบัตร",
  storyBodyTh: "ร่วมแข่งขันและส่งผลงานใน",
  site: "passionseed.org/hackathon/elemental",
} as const;

/**
 * Who signs. Unknown: Big to confirm names, roles and signature images. Each
 * prints as a visible placeholder until then.
 */
export const CERT_SIGNERS: readonly { nameTh: string; roleTh: string; placeholder: boolean }[] = [
  { nameTh: "ชื่อผู้ลงนาม (รอยืนยัน)", roleTh: "ตำแหน่ง (รอยืนยัน)", placeholder: true },
  { nameTh: "ชื่อผู้ลงนาม (รอยืนยัน)", roleTh: "ตำแหน่ง (รอยืนยัน)", placeholder: true },
];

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
