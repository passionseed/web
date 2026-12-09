/**
 * The Demo Day invitation letter (หนังสือเชิญ) a student takes to their school
 * (Angpao, 2026-12-09). A Thai external letter: number, date, subject, addressed
 * to the director, the student, team, date, time and venue, the signer and a
 * contact (decision log, 2026-11-27: schools need the venue and the organiser's
 * signature). Demo Day letters are numbered from PS-ELM 027 (the 1 Dec school
 * letters used 001 to 026). DRAFT wording by Claude, from decided facts.
 */

export const LETTER_FIRST_NUMBER = 27;
const BE_YEAR = 2569;

export type LetterSettings = {
  signerName: string;
  signerTitle: string;
  orgName: string;
  orgAddress: string;
  contact: string;
  hasSignature: boolean;
  hasStamp: boolean;
};

/** What the brain records: Big signs as co-founder, as on the 1 Dec letters; the events inbox is the contact. */
export const LETTER_DEFAULTS: Omit<LetterSettings, "hasSignature" | "hasStamp"> = {
  signerName: "",
  signerTitle: "กรรมการและผู้ร่วมก่อตั้ง",
  orgName: "PassionSeed",
  orgAddress: "",
  contact: "events@passionseed.org",
};

export type LetterInput = { number: number; issuedAt: Date; school: string; fullNameTh: string; teamName: string };

export type LetterContent = {
  numberLine: string;
  dateLine: string;
  orgName: string;
  orgAddress: string;
  subject: string;
  salutation: string;
  paragraphs: string[];
  closing: string;
  signerName: string;
  signerTitle: string;
  contactLine: string;
};

export function letterNumberLabel(n: number): string {
  return `ที่ PS-ELM ${String(n).padStart(3, "0")}/${BE_YEAR}`;
}

const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

/** "10 ธันวาคม 2569": the day in Bangkok, Buddhist year. */
export function thaiLongDate(d: Date): string {
  const b = new Date(d.getTime() + 7 * 3600_000);
  return `${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]} ${b.getUTCFullYear() + 543}`;
}

export function lettersReady(s: LetterSettings): boolean {
  return s.signerName.trim().length > 0 && s.hasSignature;
}

function schoolName(raw: string): string {
  const s = raw.trim();
  return /^(โรงเรียน|รร\.)/.test(s) ? s.replace(/^รร\.\s*/, "โรงเรียน") : `โรงเรียน${s}`;
}

export function letterContent(l: LetterInput, s: LetterSettings): LetterContent {
  const org = s.orgName.trim() || LETTER_DEFAULTS.orgName;
  const school = schoolName(l.school);
  const name = l.fullNameTh.trim();
  return {
    numberLine: letterNumberLabel(l.number),
    dateLine: thaiLongDate(l.issuedAt),
    orgName: org,
    orgAddress: s.orgAddress.trim(),
    subject: "เรื่อง ขอเชิญนักเรียนเข้าร่วมงาน Demo Day โครงการ The Next Decade: Elemental Hackathon",
    salutation: `เรียน ผู้อำนวยการ${school}`,
    paragraphs: [
      `ด้วย ${org} ได้จัดโครงการ The Next Decade: Elemental Hackathon การแข่งขันแก้ปัญหาสภาพแวดล้อมสำหรับนักเรียนชั้นมัธยมศึกษาปีที่ 3 ถึง 6 ระหว่างวันที่ 4 ถึง 12 ธันวาคม 2569 ซึ่ง ${name} นักเรียนของ${school} ในนามทีม "${l.teamName.trim()}" ได้รับคัดเลือกจากรอบคัดเลือกให้นำเสนอผลงานในงาน Demo Day`,
      `ในการนี้ ${org} จึงขอเชิญ ${name} เข้าร่วมงาน Demo Day ในวันเสาร์ที่ 12 ธันวาคม 2569 เวลา 11:00 ถึง 17:00 น. โดยเตรียมบูธได้ตั้งแต่เวลา 11:00 น. และเริ่มงานเวลา 13:00 น. ณ อาคาร CSII จุฬาลงกรณ์มหาวิทยาลัย ซึ่งผู้สนับสนุนและผู้เชี่ยวชาญในแต่ละด้านจะมาร่วมชมผลงานของนักเรียน`,
      "จึงเรียนมาเพื่อโปรดพิจารณาอนุญาตให้นักเรียนเข้าร่วมงานดังกล่าว และขอขอบคุณมา ณ โอกาสนี้",
    ],
    closing: "ขอแสดงความนับถือ",
    signerName: s.signerName.trim() ? `(${s.signerName.trim()})` : "",
    signerTitle: [s.signerTitle.trim(), org].filter(Boolean).join(" "),
    contactLine: `ติดต่อ ${s.contact.trim() || LETTER_DEFAULTS.contact}`,
  };
}

export type LetterStatus = "waiting_signature" | "waiting_bot" | "sent" | "dm_closed" | "no_discord" | "failed";

/** Where a letter stands, for the admin list. */
export function letterStatus(
  row: { version: number; sent_version: number; send_outcome: "sent" | "closed" | "failed" | "no_discord" | null },
  ready: boolean,
  hasDiscord: boolean,
): LetterStatus {
  if (!ready) return "waiting_signature";
  if (row.sent_version >= row.version) return row.send_outcome === "closed" ? "dm_closed" : "sent";
  if (!hasDiscord) return "no_discord";
  if (row.send_outcome === "failed") return "failed";
  return "waiting_bot";
}
