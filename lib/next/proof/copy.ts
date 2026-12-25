/**
 * Thai words for the proof side. DRAFT: Big has the final say on every line.
 * Facts come from the record; this file only turns them into sentences.
 * House rules: no em dashes, never talk down, never promise anything, and a
 * stop is never shown without its reason.
 */
import type { EvidenceKind, Moment, Need, NeedKind } from "../types";
import type { Line, Outcome, Unknown, WaitingOn } from "./record";

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** "12 ธ.ค." */
export const shortDay = (when: Moment): string => `${Number(when.slice(8, 10))} ${MONTHS[Number(when.slice(5, 7)) - 1]}`;
/** "12 ธ.ค. 2569", for paper, where the year matters. */
export const fullDay = (when: Moment): string => `${shortDay(when)} ${Number(when.slice(0, 4)) + 543}`;

export const KIND_WORD: Record<EvidenceKind, string> = {
  talk: "คุย",
  visit: "ไปดูถึงที่",
  sketch: "ร่างแบบ",
  build: "ทำ",
  try: "ให้ลองใช้",
  fix: "แก้",
  decision: "ตัดสินใจ",
};

/** What a partner's yes really covers. */
const SAID_WORDS: Record<EvidenceKind, string> = {
  talk: "ตอบว่าได้คุยกันจริง",
  visit: "ตอบว่าทีมมาดูจริง",
  sketch: "เป็นคนเลือกแบบ",
  build: "ตอบว่าได้รับของจริง",
  try: "เป็นคนบอกเอง",
  fix: "ตอบว่าได้รับของที่แก้แล้วจริง",
  decision: "เป็นคนตัดสินใจ",
};

/**
 * How we know a line, in words that say what the partner really did: used it, chose it,
 * or answered yes when asked whether it happened. Never a bare "confirmed".
 */
export function trustWords(line: Pick<Line, "kind" | "trust" | "partnerSaid" | "partnerUsedAt">, partner: string): string {
  if (line.trust === "disputed") return `${partner}บอกว่าไม่ใช่แบบนี้`;
  if (line.trust === "confirmed" && line.partnerUsedAt) return `${partner}หยิบไปลองใช้ ${shortDay(line.partnerUsedAt)}`;
  if (line.trust === "confirmed" && line.partnerSaid) return `${partner}${SAID_WORDS[line.kind]} ${shortDay(line.partnerSaid.at)}`;
  return line.trust === "shown" ? "ทีมบอกเอง มีของให้ดู" : "ทีมบอกเอง";
}

/** The partner saw the team come. The number is still the team's own count. */
export const teamCounted = (line: Pick<Line, "artifact" | "trust">): string | null =>
  line.artifact?.type === "count" && line.trust === "confirmed" ? "ตัวเลขทีมนับเอง" : null;

/** On one person's page: alone, or with whom. The first thing a reader asks. */
export function shareWords(kind: EvidenceKind, others: string): string {
  const verb = kind === "talk" || kind === "visit" ? "ไป" : "ทำ";
  return others ? `${verb}กับ${others}` : `${verb}คนเดียว`;
}

/** "มายด์กับเต้", "มายด์ เต้ และพลอย". After another "กับ", two names join with "และ". */
export function namesWords(names: string[], two: "กับ" | "และ" = "กับ"): string {
  if (names.length < 3) return names.join(two);
  return `${names.slice(0, -1).join(" ")} และ${names.at(-1)}`;
}

/** A teammate or mentor backing up who it was. Both sides come as ready names. */
export function whoWords(backers: string, doers: string, kind: EvidenceKind): string {
  return `${backers}ยืนยันว่า${doers}เป็นคน${kind === "talk" || kind === "visit" ? "ไป" : "ทำ"}`;
}

/** The project's result in one or two plain sentences. */
export function outcomeWords(o: Outcome, partner: string): { head: string; detail: string | null } {
  switch (o.state) {
    case "kept":
      return {
        head: o.stale ? `${partner}เก็บไว้ใช้` : `${partner}ยังใช้อยู่`,
        detail: [
          o.usedOnDays ? `หยิบมาใช้จริง ${o.usedOnDays} วัน` : null,
          o.at ? `ถามล่าสุด ${shortDay(o.at)}${o.stale ? " หลังจากนั้นยังไม่ได้ถามอีก" : ""}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "stopped":
      return { head: `${partner}เลิกใช้`, detail: o.usedOnDays ? `หลังหยิบมาใช้จริง ${o.usedOnDays} วัน` : null };
    case "fixing":
      return { head: `${partner}ขอให้แก้`, detail: o.at ? shortDay(o.at) : null };
    case "tried":
      return { head: `${partner}ลองแล้ว ยังไม่ตัดสินใจ`, detail: null };
    case "going":
      return { head: "กำลังทำ ยังไม่มีใครลอง", detail: null };
  }
}

export const DID_WORDS: Record<NeedKind, string> = {
  kept: "ทำของที่คนเอาไปใช้ต่อจริง",
  "fixed-after-feedback": "แก้ตามที่คนใช้บอก แล้วให้ลองอีกรอบ",
  "handed-over": "เอาของไปให้คนลองใช้จริง",
  "talked-first": "คุยกับเจ้าของปัญหาก่อนลงมือทำ",
  "partner-decided": "ทำจนเจ้าของปัญหาตัดสินใจได้",
};

export function unknownWords(u: Unknown, partner: string): string {
  switch (u) {
    case "nothing-confirmed":
      return "ยังไม่มีคนนอกทีมยืนยันเรื่องไหนเลย";
    case "not-tried-yet":
      return "ยังไม่มีใครได้ลองใช้ เลยยังไม่รู้ว่าใช้ได้จริงไหม";
    case "one-partner-only":
      return "มีคนลองใช้แค่ที่เดียว ที่อื่นจะใช้ได้ด้วยไหมยังไม่รู้";
    case "not-asked-lately":
      return `ไม่ได้ถาม${partner}มาเกินสองสัปดาห์ ตอนนี้ยังใช้อยู่ไหมไม่แน่ใจ`;
    case "not-counted":
      return "ไม่มีใครนับก่อนกับหลังไว้ครบ เลยมีแต่คำบอกของคนใช้";
    case "who-did-it-not-backed":
      return "ใครทำส่วนไหน ทีมเป็นคนบอกเอง ยังไม่มีเพื่อนหรือพี่เลี้ยงยืนยัน";
  }
}

const NEED_WORDS: Record<NeedKind, (n: number) => string> = {
  "talked-first": (n) => `คุยกับเจ้าของปัญหาก่อนลงมือทำ อีก ${n} งาน`,
  "handed-over": (n) => `ให้คนลองใช้จริง อีก ${n} งาน`,
  "fixed-after-feedback": (n) => `แก้ตามที่คนใช้บอก แล้วให้ลองอีกรอบ อีก ${n} งาน`,
  "partner-decided": (n) => `ทำจนเจ้าของปัญหาตัดสินใจ จะใช้ต่อหรือเลิกก็ได้ อีก ${n} งาน`,
  kept: (n) => `ทำของที่คนเอาไปใช้ต่อจริง อีก ${n} งาน`,
};
export const needWords = (need: Need): string => NEED_WORDS[need.kind](need.count);

/** "ครั้งแรกที่มายด์…" on the parent's page. */
export const FIRST_WORDS: Record<EvidenceKind, string> = {
  talk: "ไปคุยกับเจ้าของปัญหาเอง",
  visit: "ไปดูปัญหาถึงที่",
  sketch: "ร่างแบบออกมาให้คนอื่นเลือก",
  build: "ลงมือทำของที่คนอื่นจะเอาไปใช้",
  try: "เอาของไปให้คนลองใช้จริง",
  fix: "แก้งานตามที่คนใช้บอก",
  decision: "ได้คำตอบจากเจ้าของปัญหา",
};

export function waitingWords(w: WaitingOn | null, partner: string): string {
  switch (w?.who) {
    case "partner-try":
      return `ทีมส่งของให้แล้ว ตอนนี้รอ${partner}ลอง`;
    case "partner-decide":
      return `${partner}กำลังลองใช้ ตอนนี้รอคำตอบว่าจะใช้ต่อไหม`;
    case "partner-confirm":
      return `ตอนนี้รอ${partner}ยืนยันว่าเรื่องที่ทีมเล่าเกิดขึ้นจริง`;
    case "team-fix":
      return `${partner}ขอให้แก้ ทีมกำลังแก้อยู่`;
    default:
      return "ตอนนี้ไม่ได้รอใคร";
  }
}

/** One question for dinner, made from the newest thing that really happened. */
export function dinnerQuestion(latest: { kind: EvidenceKind | "keep" | "stop" | "ask-fix" } | null, partner: string): string {
  switch (latest?.kind) {
    case "stop":
      return `ทำไม${partner}ถึงเลิกใช้ แล้วลูกคิดยังไงกับเรื่องนั้น`;
    case "ask-fix":
      return `${partner}ขอให้แก้ตรงไหน แล้วจะเริ่มแก้จากอะไร`;
    case "keep":
      return `${partner}หยิบมาใช้ตอนไหนบ้าง`;
    case "try":
      return `ตอน${partner}ลองใช้ มีอะไรที่ลูกไม่ได้คิดไว้ก่อนไหม`;
    case "talk":
    case "visit":
      return `พอได้คุยกับ${partner}แล้ว มีอะไรต่างจากที่คิดไว้ตอนแรกบ้าง`;
    case "fix":
      return "แก้ตรงไหนไป แล้วรู้ได้ยังไงว่าต้องแก้ตรงนั้น";
    case "build":
    case "sketch":
      return "ทำไมถึงเลือกทำอันนี้ก่อน";
    default:
      return "ตอนนี้ติดตรงไหนอยู่ หรือกำลังรอใคร";
  }
}

export const PAPER = {
  sample: "หน้านี้เป็นตัวอย่าง คนและร้านทั้งหมดเป็นเรื่องสมมติ",
  notChecked: "ไม่ได้ให้คะแนนหรือรับรองงานนี้ หน้านี้เรียงจากสิ่งที่เกิดขึ้น และบอกว่าใครยืนยันแต่ละเรื่อง",
  legendPencil: "ดินสอ: ทีมบอกเอง",
  legendInk: "ปากกาน้ำเงิน: คนที่ใช้ตอบเอง หรือหยิบไปใช้แล้ว",
  asOf: (at: Moment) => `ข้อมูลถึง ${fullDay(at)}`,
};

export const CHOICES = { keep: "ใช้ต่อ", fix: "ขอให้แก้", stop: "เลิกใช้" } as const;
export const TRY_WORDS = { used: "ใช้ได้", stuck: "ติดขัด", notUsed: "ไม่ได้ใช้" } as const;

export const RECORD = {
  empty: (nick: string) => `ยังไม่มีบันทึก เรื่องแรกของ${nick}จะขึ้นตรงนี้หลังได้คุยกับเจ้าของปัญหา`,
  nothingOwn: (nick: string) => `ในงานนี้ยังไม่มีบันทึกว่า${nick}ทำส่วนไหน`,
  teamDid: (n: number) => `ทีมทำอีก ${n} เรื่อง`,
  hideTeam: "ซ่อนเรื่องของทีม",
  after: "หลังจากนั้น",
  noAfter: "หลังจากนั้นยังไม่มีอะไรเพิ่ม",
  whole: "อ่านทั้งเรื่อง",
  unknowns: "สิ่งที่หน้านี้ยังบอกไม่ได้",
  opened: "ไปต่อเรื่องที่ยากขึ้นได้แล้ว",
  openedWhy: (why: string) => `เพราะ${why}`,
  ifAgain: (nick: string) => `${nick}บอกว่า ถ้าทำใหม่`,
  addAgain: "ถ้าทำใหม่จะเปลี่ยนอะไร",
  againWaits: "ตอนนี้เห็นแค่ทีม พี่ทีมงานอ่านแล้วคนอื่นถึงจะเห็น",
  againHeld: "เห็นแค่ทีม พี่ทีมงานขอเก็บไว้ก่อน",
  save: "บันทึก",
  cancel: "ไม่เขียนแล้ว",
  print: "ดูแบบกระดาษหน้าเดียว",
  closed: "หน้านี้ยังไม่เปิดให้ดู",
  closedWhy: "เจ้าของหน้าต้องขอ และผู้ปกครองต้องอนุญาตก่อน",
  missing: "ไม่เจอหน้านี้",
  missingWhy: "ลิงก์อาจเก่าไปแล้ว ลองกลับไปที่ย่าน",
};

export const SHARE = {
  privateTitle: "ตอนนี้เห็นแค่เรา ทีม พี่เลี้ยง และผู้ปกครอง ถ้าผู้ปกครองอนุญาต มหาวิทยาลัยที่ทีมงานเชิญจะเห็นด้วย",
  ask: "ขอเปิดให้มหาวิทยาลัยดู",
  asked: "ส่งคำขอให้ผู้ปกครองแล้ว รอคำตอบอยู่",
  shared: "มหาวิทยาลัยที่ทีมงานเชิญเห็นหน้านี้ได้ ผู้ปกครองปิดได้ทุกเมื่อ",
  noParent: "ต้องมีผู้ปกครองในระบบก่อน ถึงจะขอเปิดได้",
};

export const PROJECT = {
  nothing: (partner: string) => `ยังไม่มีอะไรเกิดขึ้น บันทึกแรกจะมาหลังทีมได้คุยกับ${partner}`,
  waitingConfirm: (n: number, partner: string) => `มี ${n} เรื่องที่${partner}ยังไม่ได้ยืนยัน`,
  disputed: (partner: string) => `เรื่องที่${partner}เล่าไม่ตรงกับทีม`,
  disputedWhy: "เห็นแค่ทีมกับพี่เลี้ยง ยังไม่นับเป็นผลงานจนกว่าจะคุยกันให้ตรง",
  triedDays: (used: number, not: number) => [used && `ลองใช้ ${used} วัน`, not && `ไม่ได้ใช้ ${not} วัน`].filter(Boolean).join(" "),
  counted: (n: number, paper = false) => (paper ? `ใช้ไป ${n} ใบ` : `กดใช้ ${n} ครั้ง`),
  people: "ผลงานของแต่ละคน",
  responsible: (nick: string) => `${nick}ดูแล`,
  promise: "ตั้งใจว่า",
};

export const CONFIRM = {
  title: "เรื่องต่อไปนี้เกิดขึ้นจริงไหม",
  why: (team: string) => `${team}เล่าไว้แบบนี้ คำตอบของคุณจะอยู่ในผลงานของทีม`,
  yes: "จริง",
  no: "ไม่ใช่แบบนี้",
  noAsk: "จริง ๆ แล้วเป็นยังไง เล่าสั้น ๆ ได้เลย",
  noSend: "ส่งให้ทีมงาน",
  noSkip: "ไม่เขียนก็ได้",
  back: "ย้อนกลับ",
  done: "ตอบครบแล้ว ขอบคุณที่สละเวลา",
  thanks: "บันทึกแล้ว",
};

export const PARENT = {
  title: (nick: string) => `สัปดาห์นี้ของ${nick}`,
  range: (from: Moment, to: Moment) => `${shortDay(from)} ถึง ${shortDay(to)}`,
  first: (nick: string, what: string) => `ครั้งแรกที่${nick}${what}`,
  quiet: "สัปดาห์นี้ยังไม่มีเรื่องใหม่",
  between: (when: Moment) => `งานล่าสุดจบไปเมื่อ ${shortDay(when)} ทีมยังไม่ได้รับเรื่องใหม่`,
  nextQuestion: "เรื่องต่อไป อยากทำให้ใคร",
  none: (nick: string) => `${nick}ยังไม่ได้เริ่มงานแรก`,
  onlyParents: "หน้านี้สำหรับผู้ปกครองของคนที่อยู่ในทีม",
  decided: (partner: string) => `${partner}ตัดสินใจแล้ว`,
  outside: "ไปข้างนอกกับใคร",
  wentWith: (friends: string, adult: string) => [friends && `ไปกับ${friends}`, adult && `มี${adult}ดูแลอยู่ด้วย`].filter(Boolean).join(" "),
  checked: (nick: string, when: Moment, what: string) => `${nick}ตรวจไว้ก่อนแล้ว ${shortDay(when)}${what ? ` ว่า${what}` : ""}`,
  notChecked: "ไม่ได้ไปในวันที่ทีมงานตรวจไว้ ถามทีมงานได้เลย",
  noAdult: "ยังไม่มีชื่อผู้ใหญ่ที่ดูแล ถามทีมงานได้เลย",
  dinner: "ลองถามตอนกินข้าว",
  record: (nick: string) => `อ่านผลงานทั้งหมดของ${nick}`,
  recordWhy: "หน้าเดียวกับที่มหาวิทยาลัยจะเห็น ไม่มีฉบับที่แต่งให้สวยกว่านี้",
  askTitle: (nick: string) => `${nick}ขอเปิดผลงานให้มหาวิทยาลัยที่ทีมงานเชิญเข้ามาดู`,
  askWhat: "มหาวิทยาลัยจะเห็นชื่อเล่น ชื่อทีม และงานที่ทำ ไม่เห็นนามสกุล โรงเรียน รูปถ่าย หรือช่องทางติดต่อ ถ้าอยากถามอะไรต้องถามผ่านทีมงาน",
  allow: "อนุญาต",
  notNow: "ยังไม่เปิด",
  look: "ดูหน้าที่จะเปิดให้ดู",
  open: "มหาวิทยาลัยที่ทีมงานเชิญเห็นผลงานนี้ได้",
  close: "ปิดไม่ให้ดู",
};

export const PEOPLE = {
  title: "คนที่ทำของให้คนใช้จริงมาแล้ว",
  why: "เลือกจากสิ่งที่เกิดขึ้น ไม่มีคะแนน เห็นเฉพาะคนที่ผู้ปกครองอนุญาต",
  all: "ทุกคน",
  filters: { kept: "คนยังใช้อยู่", "fixed-after-feedback": "แก้ตามที่คนใช้บอก" } as const,
  none: "ยังไม่มีใครเปิดผลงานให้ดู",
  noneWhy: "เจ้าของผลงานต้องขอเอง และผู้ปกครองต้องอนุญาตก่อน",
  noMatch: "ยังไม่มีใครตรงกับข้อนี้",
  asked: (partner: string) => `เพราะ${partner}ขอให้แก้:`,
  ask: (nick: string) => `ถามทีมงานเรื่อง${nick}`,
  askWhy: (nick: string) => `คำถามไปถึงทีมงาน ไม่ได้ส่งถึง${nick}โดยตรง`,
  askHint: "อยากรู้อะไรเพิ่ม",
  send: "ส่งให้ทีมงาน",
  sent: "ส่งแล้ว ทีมงานจะเป็นคนตอบ",
  team: "คนในทีม",
};

export const A4 = {
  did: (nick: string) => `${nick}ทำอะไร`,
  why: "ทำเพื่ออะไร",
  how: "ทำยังไง",
  result: "ผลเป็นยังไง",
  unknown: "สิ่งที่ยังไม่รู้",
  others: "งานอื่น",
  more: (n: number) => `และอีก ${n} เรื่อง อยู่ในหน้าเต็ม`,
  print: "พิมพ์ หรือบันทึกเป็น PDF",
  pick: "เลือกงานหลักของหน้านี้",
  nothing: "ยังไม่มีงานให้พิมพ์",
};

export const NEW_LINE = (names: string) => `อยู่ในผลงานของ${names}แล้ว`;

export const MOMENT = {
  answered: (partner: string) => `${partner}ตอบแล้ว`,
  lands: (names: string, choice: "keep" | "fix" | "stop") =>
    `อยู่ในผลงานของ${names}แล้ว${choice === "stop" ? " พร้อมเหตุผลว่าทำไมถึงหยุด" : ""}`,
  gate: "ประตูน้ำปลายคลองเปิดแล้ว",
  toGate: "ไปดูที่ประตูน้ำ",
};

export const BACK = {
  town: { href: "/next", label: "กลับไปที่ย่าน" },
  week: { href: "/next/parent", label: "กลับไปสัปดาห์นี้" },
  people: { href: "/next/people", label: "กลับไปดูทุกคน" },
};
/** On a line filled in with the preview's sample button. */
export const SAMPLE_LINE = "กดปุ่มตัวอย่าง ไม่ได้ทำเอง";

/** Opening the very version that was handed over. */
export const THING = {
  open: (version: number) => (version > 1 ? `เปิดดูของที่แก้แล้ว รอบที่ ${version}` : "เปิดดูของที่ทำ"),
  close: "ปิด",
  note: "ลองกดได้ ไม่นับเป็นการใช้จริง",
  onPaper: "ของจริงพิมพ์ใส่กระดาษไปให้ใช้ กดในนี้ไม่นับเป็นการใช้จริง",
};

/** The partner's own count, before and during. */
export const COUNTED = {
  before: "ก่อนลอง",
  after: "ตอนลอง",
  perDay: (n: number) => `เฉลี่ยวันละ ${n} ครั้ง`,
  days: (n: number) => `นับ ${n} วัน`,
  duringDays: (n: number, used: number) => (used < n ? `นับ ${n} วัน ในนั้นลองใช้ ${used} วัน` : `นับ ${n} วัน ลองใช้ทุกวัน`),
  by: (partner: string, what: string) => `${partner}นับเองว่าเจอเรื่อง “${what}” วันละกี่ครั้ง`,
};
