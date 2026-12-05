import { piiKind } from "@/lib/elemental/core/pii";

/**
 * Board-note redaction for the team evidence view (team-evidence.ts).
 *
 * Board notes are typed freely on the canvas and were never checked when
 * written (unlike /tester, which refuses contacts at entry), and the view is
 * read by adults outside the team, partly on a no-login link. So this is
 * stricter than piiKind: when unsure, it holds the note back.
 *
 * Two rules:
 * 1. Lines about a person or quoting one are cut: the board's own templates
 *    and the /tester note ask for them (คนที่คุย, คนที่ลอง, คนที่ดู, เขาพูดว่า:
 *    lib/elemental/board/copy.ts and bot/src/elemental/copy/tester.ts), and
 *    they are the "who" and "quote" fields that never leave the server.
 * 2. A note that seems to hold a contact is held back whole: anything
 *    piiKind catches, any contact label (LINE, IG, Discord, Facebook, email,
 *    username, แอท/ดอท, in Thai or English, even spelled with spaces between
 *    the letters), a handle-shaped word (mint_2010, somchai99), a phone label
 *    followed by digits, nine or more digits in a run (spaced, Thai digits, or
 *    spelled out as ศูนย์แปดหนึ่ง…), or an address (บ้านเลขที่, a ซอย or ถนน
 *    with a number).
 *
 * Known false holds, kept on purpose: "line chart" and "มือถือ 10 คน".
 */

/** Line starts that describe a person or quote one. */
export const PERSON_LINE_LABELS = ["คนที่คุย", "คนที่ลอง", "คนที่ดู", "ใครลอง", "เขาพูดว่า"] as const;
/** A line that is only a quotation: the /tester note's quote line before the board's labels. */
const QUOTE_LINE = /^["“”'‘’«]/;

const INVISIBLE = /[\u00ad\u200b-\u200d\u2060\ufeff]/g;
const THAI_DIGITS = /[๐-๙]/g;

/** Letters and digits on either side, so "online", "deadline" and "idea" don't match "line" or "id". */
const LATIN_LABEL =
  /(?<![a-z0-9])(?:line|lineid|ig|insta|instagram|discord|fb|facebook|tiktok|twitter|telegram|whatsapp|snapchat|e-?mail|mail|gmail|hotmail|outlook|id|username|userid|user\s*name|user\s*id)(?![a-z0-9])/;
/**
 * ไลน์ but not ออนไลน์ or ออฟไลน์; เมล์ and อีเมล but not เมล็ด; เฟส alone is
 * also "phase" (เฟสแรก), so only เฟส with a colon or after แอด counts.
 */
const THAI_LABEL =
  /(?<!ออน|ออฟ)ไลน์|ไอดี|ไอจี|อินสตา|ดิสคอร์ด|ดิสคอด|เฟสบุ๊|เฟซบุ๊|เฟสบุค|เฟซบุค|เฟบุ๊|เฟ[สซ]\s*[:：]|แอดเฟ[สซ]|ติ๊กต็อก|ติ๊กต๊อก|ติกตอก|ทวิตเตอร์|เทเลแกรม|อีเมล|เมล์|จีเมล|ฮอตเมล|แอท|ดอท|ยูสเซอร์|ยูสเซอ|ยูสเนม|ชื่อผู้ใช้|บ้านเลขที่|เลขที่บ้าน|ที่อยู่|รหัสไปรษณีย์/;
/** A ซอย or ถนน with a number after its name: "ซอยสุขุมวิท 21", "ถ.พหลโยธิน 5". */
const ADDRESS = /(?:ซอย|ซ\.|ถนน|ถ\.)\s*[^\s\d]+\s*\d/;
/** mint_2010, mint.2010, somchai99: a word shaped like a username. */
const HANDLE_WORD = /(?<![a-z0-9_.])(?:[a-z][a-z0-9]*[._][a-z0-9]+|[a-z]{3,}\d{2,})(?![a-z0-9])/;
const PHONE_LABEL = /(?:เบอร์|โทร|มือถือ|(?<![a-z])(?:tel|phone|mobile))\s*[:.]?\s*\d/;
const DIGIT_RUN = /(?:\d[\s.\-–]*){9,}/;
const HANDLE = /@\s*[a-z0-9._]/;

/** Thai digit words, for numbers spelled out to get past a digit check. */
const THAI_NUMBER_WORDS: Record<string, string> = {
  ศูนย์: "0",
  หนึ่ง: "1",
  สอง: "2",
  สาม: "3",
  สี่: "4",
  ห้า: "5",
  หก: "6",
  เจ็ด: "7",
  แปด: "8",
  เก้า: "9",
};
const THAI_NUMBER_WORD = new RegExp(Object.keys(THAI_NUMBER_WORDS).join("|"), "g");
/** Single Latin letters with spaces or dots between them: "l i n e", "f.b". */
const SPACED_LETTERS = /(?<![a-z])[a-z](?:[\s.\-_*]+[a-z](?![a-z]))+/g;

/** The text as the rules read it: invisible characters gone, Thai digits Arabic, compatibility forms folded, lower case, spaced-out letters joined. */
function fold(text: string): string {
  return text
    .normalize("NFKC")
    .replace(INVISIBLE, "")
    .replace(THAI_DIGITS, (d) => String(d.charCodeAt(0) - 0x0e50))
    .toLowerCase()
    .replace(SPACED_LETTERS, (run) => run.replace(/[^a-z]/g, ""));
}

/** True when the text seems to hold a contact, or a label that usually comes with one. */
export function holdsContact(text: string): boolean {
  if (!text) return false;
  if (piiKind(text)) return true;
  const t = fold(text);
  if (LATIN_LABEL.test(t) || THAI_LABEL.test(t) || HANDLE.test(t) || HANDLE_WORD.test(t) || ADDRESS.test(t)) return true;
  // Numbers, with digit words read as digits (only here: ห้าม, เก้าอี้ would read oddly anywhere else).
  const n = t.replace(THAI_NUMBER_WORD, (w) => THAI_NUMBER_WORDS[w]);
  return PHONE_LABEL.test(n) || DIGIT_RUN.test(n);
}

/** The text without its lines about a person or quoting one. */
export function stripPersonLines(text: string): string {
  return text
    .split(/\r\n?|\n/)
    .filter((line) => {
      const start = line.trim();
      return !QUOTE_LINE.test(start) && !PERSON_LINE_LABELS.some((label) => start.startsWith(label));
    })
    .join("\n");
}
