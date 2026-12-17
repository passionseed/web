import { escapeMarkdown } from "discord.js";

import { ELEMENT_LABELS, type ElementKey } from "../../../../lib/elemental/core/index";
import { mentorTimeLabel } from "../../../../lib/elemental/core/mentor";
import { plot, project } from "./teams";

/**
 * DMs to mentors (adults), features/mentordm.ts: the request with ✅ / ❌ and
 * the brief 5 minutes before an accepted talk. Every Thai line is DRAFT and
 * waits for the three-model Thai review in the root AGENTS.md ([TH-REVIEW]).
 * Never a student's name: members show only as Discord mentions, and the
 * message is sent with allowed_mentions parse [] so nobody is pinged.
 * No em dashes.
 */

/** Longest topic note shown, in characters. */
export const NOTE_MAX = 300;

/** A student-typed note on one inert line: no mentions, no raw ids, no markdown, capped. */
export function noteLine(note: string | null | undefined): string {
  const flat = String(note ?? "")
    .replace(/<(?:@[!&]?|#)\d+>/g, "@")
    .replace(/@(everyone|here)/gi, "@\u200b$1")
    .replace(/\d{17,}/g, "#")
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const chars = [...flat];
  const cut = chars.length > NOTE_MAX ? `${chars.slice(0, NOTE_MAX - 1).join("")}…` : flat;
  return escapeMarkdown(cut);
}

export interface DmTeam {
  slot: number | null;
  element: ElementKey | null;
  name: string;
}

function teamLine(t: DmTeam): string {
  const head = t.slot === null ? "ทีม" : `ทีม ${plot(t.slot)}`;
  const name = project(t.name.slice(0, 80)) || "(ยังไม่ตั้งชื่อ)";
  return `${head} · **${name}**${t.element ? ` (ธาตุ${ELEMENT_LABELS[t.element].th})` : ""}`;
}

export const MENTOR_DM = {
  // [TH-REVIEW] the request DM: a team booked a talk; accept or decline with the buttons.
  ask: (x: { team: DmTeam; slot: string; minutes: number; note: string; doorUrl: string }) =>
    [
      "📩 **มีทีมขอนัดคุยกับคุณ** (Elemental Hackathon)",
      teamLine(x.team),
      `เวลา: ${mentorTimeLabel(x.slot)} (${x.minutes} นาที)`,
      x.note ? `เรื่องที่อยากคุย: ${x.note}` : "",
      "",
      `กดปุ่มด้านล่างเพื่อตอบ หรือตอบบนเว็บ: <${x.doorUrl}>`,
      "คุยกันทั้งทีมในห้องเสียงบน Discord ไม่มีการคุยตัวต่อตัว",
    ]
      .filter((line, i, all) => line !== "" || (i > 0 && all[i - 1] !== ""))
      .join("\n"),
  // [TH-REVIEW] the two buttons.
  yes: "ตอบรับ",
  no: "ไม่สะดวก",

  // [TH-REVIEW] the line added under the request after a click (the buttons go away).
  outcome: {
    confirmed: (room: number | null) =>
      `✅ ตอบรับแล้ว${room ? ` ห้อง Discord ที่ ${room}` : ""} บอทจะแจ้งทีม และส่งรายละเอียดให้คุณ 5 นาทีก่อนเริ่ม`,
    cancelled: "❌ แจ้งทีมแล้วว่าคุณไม่สะดวกเวลานี้ ทีมจะเลือกเวลาอื่น",
    already_confirmed: "นัดนี้ตอบรับไปแล้ว (อาจตอบบนเว็บ) ไม่ต้องทำอะไรเพิ่ม",
    already_cancelled: "นัดนี้ยกเลิกไปแล้ว ไม่ต้องทำอะไรเพิ่ม",
    past: "นัดนี้เลยเวลาแล้ว ตอบไม่ได้แล้ว",
    not_found: "ไม่พบนัดนี้แล้ว",
  },
  // [TH-REVIEW] only for whoever the booking's mentor is not.
  notYours: "ปุ่มนี้ใช้ได้เฉพาะ Mentor ของนัดนี้",
  // [TH-REVIEW] the database could not be reached.
  busy: "ตอนนี้ระบบยุ่ง ลองกดอีกครั้งในอีกสักครู่ หรือตอบบนเว็บ",

  // [TH-REVIEW] the brief, 5 minutes before an accepted talk.
  brief: (x: {
    team: DmTeam;
    slot: string;
    voiceId: string | null;
    room: number | null;
    note: string;
    members: readonly string[];
    boardUrl: string;
  }) =>
    [
      `⏰ **อีกไม่เกิน 5 นาที นัดคุยกับทีมเริ่ม** (${mentorTimeLabel(x.slot)})`,
      teamLine(x.team),
      x.voiceId
        ? `ห้องเสียงของทีม: <#${x.voiceId}>${x.room ? ` (ห้อง Discord ที่ ${x.room})` : ""}`
        : x.room
          ? `ห้อง Discord ที่ ${x.room}`
          : "ห้องเสียง: ทีมงานจะแจ้งในเซิร์ฟเวอร์",
      x.note ? `เรื่องที่อยากคุย: ${x.note}` : "",
      x.members.length
        ? `สมาชิก ${x.members.length} คน: ${x.members.map((id) => `<@${id}>`).join(" ")}`
        : "สมาชิก: ยังไม่มีใครในทีมเชื่อม Discord",
      `ไวท์บอร์ดของทีม (เข้าระบบ Mentor): <${x.boardUrl}>`,
    ]
      .filter(Boolean)
      .join("\n"),
} as const;
