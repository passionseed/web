/**
 * The safety rules for SHIFT High, in one place. Every page that sends a student to meet someone, or a
 * mentor to meet a team, shows these and writes none of its own.
 *
 * The strict rule holds until Big names the adult who checks places: students talk only to family,
 * people at school and people their family knows. It matches the class sheets for January 2027.
 * Every Thai line is a DRAFT until Big rewrites it.
 */

/** Who checks a place, and where to ask, until Big names the adult. */
export const CHECKER = "ทีมงาน PassionSeed (รอใส่ชื่อ)";
export const ASK_AT = "ถามได้ใน #คุยกัน-รอบ1";

/** SAFETY_TOP at a glance, in the same order. Always in view where a team meets someone; the full rules are one tap away. DRAFT */
export const SAFETY_GLANCE = ["รอทีมงานตรวจก่อน", "ไม่ไปคนเดียว", "รู้สึกไม่ดี ออกมาเลย", "บอกตอนถึงและกลับ"] as const;

/** What the adult who checks a place must know before a team may go. All of them, or the team stays. DRAFT: Big decides the list. */
export const PLACE_CHECKS = ["คนที่บ้านหรือโรงเรียนของทีมรู้จักที่นี่", "มีคนอื่นอยู่ด้วย และไปในเวลาทำการ", "รู้แล้วว่าใครไปกับทีม"] as const;

/** The three that matter most, then the one testers kept missing. */
export const SAFETY_TOP: readonly string[] = [
  // Every place, known or not: this path sends teams to watch real work.
  `รอ${CHECKER} ตรวจก่อน ถึงจะไปที่ไหนได้ ${ASK_AT}`,
  "ไม่ไปคนเดียว มีเพื่อนในทีม ผู้ปกครอง หรือครูไปด้วย",
  "รู้สึกไม่ดี ออกมาได้เลย ไม่มีผลกับงานทีม",
  "ถึงแล้วบอก กลับแล้วบอก ในห้องของทีม",
];

/**
 * For the voyage, where most talks are at home or at school: those need no check, any other place still does
 * (r1-curriculum, section 5: staff look at each place before the first visit). The other three rules are the same. DRAFT
 */
const ELSEWHERE = `นอกบ้านและนอกโรงเรียน รอ${CHECKER} ตรวจที่ก่อน ${ASK_AT}`;
export const VOYAGE_SAFETY = {
  title: "ก่อนไปเจอเขา",
  /** In view on the closed row. Said as something to do, not as a warning (Big, 27 Dec: the icons made it scary). */
  hint: "ชวนเพื่อนไปด้วย บอกที่บ้านก่อน",
  top: [ELSEWHERE, ...SAFETY_TOP.slice(1)],
  /** From the class guide's safety rules. */
  more: {
    label: "ขอก่อนทุกครั้ง",
    lines: ["บอกเขาว่าไม่สะดวกก็ไม่เป็นไร หยุดตอนไหนก็ได้", "ถ้าเป็นเด็ก ขอผู้ปกครองของเขาด้วย", "ไม่ถามเรื่องสุขภาพ การถูกทำร้าย หรือปัญหาเงินในบ้าน", "ถ้าเขาเล่าเรื่องน่าเป็นห่วง ไม่ต้องถามต่อ บอกพี่วันนั้นเลย"],
  },
  /** Said on a loop with someone the family knows, who may be anywhere. */
  elsewhere: ELSEWHERE,
} as const;

/** The rest, folded right under them, in the order a student needs them. At most four short lines each. */
export const SAFETY_GROUPS: readonly { label: string; lines: readonly string[] }[] = [
  {
    label: "ก่อนไป",
    lines: [
      "คุยได้เฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก",
      "บอกที่บ้านว่าไปไหน กี่โมง กับใคร กลับยังไง",
      "นัดในที่ที่มีคนอื่นอยู่ และในเวลาทำการ",
    ],
  },
  {
    label: "ตอนอยู่ที่นั่น",
    lines: ["ขอเขาก่อนจดคำพูดไปใช้ ถ่ายรูป อัดเสียง หรือเอ่ยชื่อ"],
  },
  {
    label: "ไม่ทำเด็ดขาด",
    lines: [
      "ไม่นัด ไม่ไป และไม่โทรหาคนที่ไม่มีใครในบ้านหรือโรงเรียนรู้จัก",
      "ไม่แลกไลน์ส่วนตัว คุยในกลุ่มที่มีพี่อยู่ด้วย",
      "ไม่เซ็นอะไร และไม่รับเงิน ถ้าเขาให้ ถามที่บ้านก่อน",
      "ไม่เอาชื่อจริง เบอร์ หรือข้อมูลส่วนตัวของใครมาใส่บอร์ด",
    ],
  },
];

/** The same rule in one line, for the AI coach. */
export const WHO_TO_MEET_LINE = "ฉันคุยได้เฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก และต้องมีเพื่อนในทีมหรือผู้ใหญ่ที่บ้านไปด้วย ห้ามแนะนำให้ไปหาหรือโทรหาคนที่ไม่รู้จัก";

/** When only one student turns up: never one adult and one student alone, by voice or in private chat. */
export const ONE_STUDENT = {
  /** The mentor's rule at a glance. */
  glance: "น้องมาคนเดียว กลับมาห้องรวมที่มีผู้ใหญ่ 2 คน",
  student: "ถ้าวันนั้นมาคนเดียว ไปคุยในห้องรวมที่มีพี่อยู่ 2 คน หรือพิมพ์คุยใน #คุยกัน-รอบ1 แทน",
  mentor: [
    "มีน้องมาคนเดียว: ไม่เข้าห้องทีมคนเดียว เรียกกลับมาห้องรวมที่มีผู้ใหญ่ 2 คน",
    "ถ้ามีผู้ใหญ่คนเดียว พิมพ์คุยใน #คุยกัน-รอบ1 ห้ามคุยเสียงสองต่อสอง คุยเสียงได้เมื่อมีคนที่สามเข้ามา",
  ],
} as const;
