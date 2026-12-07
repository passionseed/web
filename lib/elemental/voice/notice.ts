/**
 * The voice-room log notice (HAC-117, Big 2026-12-07): the one copy shared by
 * the public page (/hackathon/elemental/terms#voice-log) and the bot's Discord
 * post (bot/src/elemental/features/voiceconsent.ts). Pure: no imports, so the
 * bot can import it too.
 *
 * The bot logs voice-room time only for people whose current choice is "ok"
 * (20261208000000_elemental_voice_consent.sql enforces it). Bump
 * VOICE_NOTICE_VERSION when the notice changes in substance; each choice
 * stores the version it answered.
 */

export const VOICE_NOTICE_VERSION = "voice-1";
export const VOICE_NOTICE_ANCHOR = "voice-log";
export const VOICE_NOTICE_PATH = `/hackathon/elemental/terms#${VOICE_NOTICE_ANCHOR}`;
export const VOICE_NOTICE_URL = `https://www.passionseed.org${VOICE_NOTICE_PATH}`;

/**
 * The date the voice rows that say who someone is are deleted by: 30 days
 * after the hackathon (Demo Day Sat 12 Dec 2026), decided by Big 2026-12-07.
 * Not automatic: docs/hackathon/elemental-voice-log.md says who deletes them.
 */
export const VOICE_DELETE_BY = { iso: "2027-01-11", th: "11 ม.ค. 2027", en: "11 Jan 2027" } as const;

export const VOICE_NOTICE = {
  th: {
    title: "แจ้งก่อนเริ่มเก็บข้อมูลห้องเสียง",
    lines: [
      "บอทของ PassionSeed จะเก็บเวลาเข้าออกห้องเสียงของทีมใน Discord และสถานะว่าเปิดไมค์ เปิดกล้อง หรือแชร์จออยู่ไหม เฉพาะของคนที่กด \"ตกลง\"",
      "บอทไม่ได้อัดเสียง ไม่ได้บันทึกภาพกล้องหรือหน้าจอ และไม่ได้เก็บสิ่งที่คุยกัน",
      "ทีมงานใช้ข้อมูลนี้ภายในเท่านั้น เพื่อดูว่าการนั่งทำงานด้วยกันเกี่ยวกับผลงานแค่ไหน ไม่เผยแพร่ และไม่ได้ใช้ให้คะแนนหรือจัดอันดับ",
      `จะลบส่วนที่บอกว่าเป็นใครภายใน 30 วันหลังจบงาน (ภายใน ${VOICE_DELETE_BY.th})`,
      "กด \"ไม่ตกลง\" ได้ แข่งได้ครบทุกอย่างเหมือนเดิม เปลี่ยนใจได้ทุกเมื่อ ถ้ากดไม่ตกลงทีหลัง เราจะลบข้อมูลห้องเสียงของคุณ",
      "สงสัยถามได้ที่ #ถามทีมงาน หรือทักไลน์ทีมงาน",
    ],
    parentsTitle: "สำหรับผู้ปกครอง",
    parents: [
      "บอทเก็บเฉพาะเวลาเข้าออกห้องเสียงของทีม และสถานะเปิดไมค์ เปิดกล้อง หรือแชร์จอ ของนักเรียนที่กด \"ตกลง\" ไม่ได้อัดเสียง ไม่ได้บันทึกภาพกล้องหรือหน้าจอ และไม่ได้เก็บสิ่งที่คุยกัน",
      "นักเรียนเปลี่ยนใจได้ทุกเมื่อ ถ้าไม่ตกลง ก็แข่งได้ครบทุกอย่างเหมือนเดิม",
      "ผู้ปกครองขอดู ลบ หรือคัดค้านได้ทุกเมื่อ ทักไลน์ทีมงาน",
    ],
  },
  en: {
    title: "Before we start logging voice rooms",
    lines: [
      "The PassionSeed bot records when people join and leave their team's voice room on Discord, and whether their mic, camera or screen share is on, only for people who press \"ตกลง\" (OK).",
      "The bot does not record audio, does not save camera or screen video, and does not keep what is said.",
      "The team uses this internally only, to see how working together relates to the results. It is not published and is not used for scores or rankings.",
      `The parts that show who someone is are deleted within 30 days after the hackathon ends (by ${VOICE_DELETE_BY.en}).`,
      "You can press \"ไม่ตกลง\" (not OK) and still take part in everything. You can change your mind any time; if you switch to not OK later, we delete your voice-room data.",
      "Questions: ask in #ถามทีมงาน or message the team on LINE.",
    ],
    parentsTitle: "For parents",
    parents: [
      "The bot keeps only team voice-room join and leave times and whether the mic, camera or screen share is on, for students who press OK. No audio, camera or screen video, or conversation is recorded.",
      "Students can change their choice any time. Saying no changes nothing about the competition.",
      "Parents can ask to see or delete this data, or object, any time: message the team on LINE.",
    ],
  },
  discord: {
    forwardToParents: "ส่งลิงก์ด้านล่างให้ผู้ปกครองอ่านได้",
    /** The DM's opening line (features/voicedm.ts): why they got it. */
    dmIntro: "คุณเข้าห้องเสียงของทีมแล้ว แต่ยังไม่ได้กด \"ตกลง\" หรือ \"ไม่ตกลง\"",
    readButton: "อ่านฉบับเต็ม",
    ok: "ตกลง",
    notOk: "ไม่ตกลง",
    savedOk: "บันทึกแล้ว: ตกลง บอทจะเก็บเวลาห้องเสียงของคุณ เปลี่ยนใจได้ทุกเมื่อ แค่กดปุ่มอีกครั้ง",
    savedNotOk: "บันทึกแล้ว: ไม่ตกลง บอทจะไม่เก็บข้อมูลห้องเสียงของคุณ และลบส่วนที่เคยเก็บไว้แล้ว เปลี่ยนใจได้ทุกเมื่อ แค่กดปุ่มอีกครั้ง",
  },
} as const;

/** The Discord post's text: the Thai notice, then the line about parents. intro: a line above it (the DM). */
export function voiceNoticeDiscordText(intro?: string): string {
  const t = VOICE_NOTICE.th;
  return [...(intro ? [intro, ""] : []), `**${t.title}**`, ...t.lines.map((l) => `- ${l}`), "", VOICE_NOTICE.discord.forwardToParents].join("\n");
}
