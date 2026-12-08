/**
 * Judge rooms (features/judgerooms.ts): the /el judge-rooms setup answer, the
 * panel in each judge room's chat (Start, Next, List, Select), the line in a
 * team's own chat when its waiting room opens, and the private answers.
 * Thai first, short, no em dashes. Counts and team names only, never a
 * student's name. Every Thai line waits for a native review ([TH-REVIEW]).
 */

const pad = (k: number) => String(k).padStart(2, "0");

export const JUDGE = {
  // Names in Discord. Setup and the poller find rooms by these names, so renaming one breaks the link.
  categoryName: "⚖️ Judging",
  judgeRoomName: (n: number) => `⚖️ Judge ${n}`,
  /** "⏳ 1-03 Apollo": judge room 1, the 3rd team on its list. The "1-03 " part is how the bot finds it again. */
  teamWaitingRoomName: (n: number, k: number, team: string) => `⏳ ${n}-${pad(k)} ${team}`,
  teamWaitingRoomPrefix: (n: number, k: number) => `⏳ ${n}-${pad(k)} `,
  /** The shared waiting rooms of the first version; setup deletes them when they are empty. */
  oldWaitingRoomName: (n: number) => `⏳ Waiting ${n}`,
  /** The Discord role, by name, that may enter judge rooms and press the buttons (Angpao, 2026-12-07). */
  staffRoleName: "staff",

  setupDescription: "Host: build the judge rooms from a schedule file, with Start, Next, List and Select",
  optSchedule: "CSV: room,time,channel_id,name (channel_id = the team's own text channel)",

  // [TH-REVIEW] the panel in each judge room's chat. Students can't read this chat.
  panelTitle: (n: number, day: string) => `⚖️ ห้องกรรมการ ${n} · ${day}`,
  panelHelp: [
    "▶️ **เริ่ม** ดึงทีมแรกเข้าห้อง",
    "⏭️ **ถัดไป** ตัดทีมในห้องออก แล้วดึงทีมที่มี ⏭️ เข้ามา",
    "📋 **รายชื่อ** ดูคิวและจำนวนคนในห้องรอ",
    "🔁 **เลือก** ตั้งทีมที่จะดึงครั้งถัดไป (เช่น กดถัดไปพลาด อยากเรียกทีมเดิมกลับ)",
    "ห้องรอของแต่ละทีมเปิดเองตามเวลา 5 นาทีก่อนคิว และหายไป 5 นาทีหลังทีมถูกดึงเข้าห้อง",
  ].join("\n"),
  startButton: "เริ่ม",
  nextButton: "ถัดไป",
  listButton: "รายชื่อ",
  selectButton: "เลือก",
  selectPlaceholder: "เลือกทีมที่จะดึงครั้งถัดไป",
  statusWord: { pending: "รอคิว", in: "อยู่ในห้อง", done: "นำเสนอแล้ว" } as const,
  waitingCount: (people: number) => ` · ห้องรอ ${people} คน`,

  // [TH-REVIEW] one message in the team's own chat, tagging every member.
  teamRoomOpen: (mentions: string, team: string, waitingId: string, time: string, n: number) =>
    [
      mentions,
      `ห้องรอของทีม **${team}** เปิดแล้ว 👉 <#${waitingId}>`,
      `คิวนำเสนอ ${time} น. ห้องกรรมการ ${n} เข้าไปรอในห้องนี้ได้เลย กรรมการจะดึงทีมเข้าห้องเองเมื่อถึงคิว`,
    ]
      .filter(Boolean)
      .join("\n"),
  teamRecalled: (mentions: string, team: string, waitingId: string, n: number) =>
    [mentions, `กรรมการห้อง ${n} เรียกทีม **${team}** อีกครั้ง 👉 <#${waitingId}>`, "เข้าไปรอในห้องนี้ได้เลย กรรมการจะดึงทีมเข้าห้องเอง"].filter(Boolean).join("\n"),

  // [TH-REVIEW] private answers to the person who pressed.
  notAllowed: "ปุ่มนี้กดได้เฉพาะกรรมการ, Staff และ Host",
  notJudgeRoom: "ห้องนี้ยังไม่มีตาราง ให้ Host พิมพ์ /el judge-rooms พร้อมไฟล์ตาราง",
  oldButton: "ปุ่มนี้เป็นของรุ่นเก่า ใช้แผงล่าสุดในแชทนี้แทน",
  stalePanel: "แผงนี้เก่าแล้ว ใช้แผงล่าสุดด้านล่างแทน",
  busy: "กำลังทำงานอยู่ รอสักครู่แล้วค่อยกดใหม่",
  cooldown: (seconds: number) => `เพิ่งเรียกทีมไป รออีก ${seconds} วินาทีแล้วค่อยกดใหม่ (กันกดซ้ำแล้วตัดทีมที่เพิ่งเข้ามา)`,
  noMovePermission: "บอทไม่มีสิทธิ์ Move Members ให้ Host เพิ่มสิทธิ์นี้ให้บทบาทของบอทก่อน",
  alreadyStarted: "เริ่มไปแล้ว ใช้ปุ่ม ถัดไป แทน",
  called: (o: { out: number; moved: number; failed: number; team: string | null; time: string | null; roomWasOpen: boolean }) =>
    [
      o.team ? `ดึงทีม **${o.team}** (${o.time}) เข้ามา ${o.moved} คน · ตัดออก ${o.out} คน` : `ตัดออก ${o.out} คน · ไม่มีทีมเหลือในคิวแล้ว ใช้ปุ่ม เลือก ถ้าจะเรียกทีมไหนอีก`,
      o.team && o.moved === 0
        ? o.roomWasOpen
          ? "ทีมยังไม่อยู่ในห้องรอ ถ้าเข้ามาภายใน 5 นาที บอทจะดึงเข้าห้องให้เอง"
          : "ห้องรอของทีมเพิ่งเปิดและแท็กทีมแล้ว ถ้าเข้ามาภายใน 5 นาที บอทจะดึงเข้าห้องให้เอง"
        : null,
      o.failed > 0 ? `ย้ายไม่สำเร็จ ${o.failed} คน ให้ Staff ลากเข้ามาเอง` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  picked: (team: string, waitingId: string) => `ตั้งแล้ว: กด ถัดไป เพื่อดึงทีม **${team}** · ห้องรอเปิดและแท็กทีมแล้ว <#${waitingId}>`,
  pickGone: "ไม่พบทีมนี้ในตารางแล้ว ลองกด เลือก อีกครั้ง",
  /** One line in the judge chat so the other judges see who pressed; a mention there never pings. */
  pressedBy: (userId: string, what: string) => `<@${userId}> ${what}`,
  pressedWhat: { start: "กด เริ่ม", next: "กด ถัดไป", select: "กด เลือก" } as const,
  kickReason: (n: number) => `Elemental judge room ${n}: next team called`,
  moveReason: (n: number) => `Elemental judge room ${n}: team called in from its waiting room`,
  openReason: (n: number) => `Elemental judge room ${n}: team waiting room opens`,
  closeReason: (n: number) => `Elemental judge room ${n}: team waiting room closes 5 minutes after the call or the team's time, whichever is later`,

  // Setup answers (Host only), in English like the other staff tools' setup lines.
  noPaidRole: "Set the Paid role in elemental_settings first: the rooms are built around it.",
  missingBotPermissions: (names: string[]) => `The bot's server role is missing: ${names.join(", ")}. Add them and run /el judge-rooms again.`,
  scheduleUnreadable: "Could not read the schedule file. Attach a CSV (UTF-8) with lines: room,time,channel_id,name",
  scheduleErrors: (lines: string[]) =>
    ["The schedule file has problems, nothing was changed:", ...lines.slice(0, 15), lines.length > 15 ? `...and ${lines.length - 15} more` : null].filter(Boolean).join("\n"),
  setupDone: (o: { rooms: number[]; teams: number; created: number; removedOld: number; staffRole: boolean; judgeRole: boolean }) =>
    [
      `Judge rooms ready: ${o.rooms.map((n) => `Judge ${n}`).join(", ")} with ${o.teams} team slot(s), a fresh panel in each judge chat.`,
      `Created ${o.created} channel(s); removed ${o.removedOld} old shared waiting room(s).`,
      "Each team's waiting room opens 5 minutes before its time, and the team is tagged in its own chat.",
      o.judgeRole ? null : "Warning: no Judge role is set in elemental_settings, so only Host (and Staff) can enter and press.",
      o.staffRole ? null : 'Warning: no Discord role named "Staff" was found, so only Judge and Host can enter and press.',
      "Running it again keeps who has already pitched (matched by team channel).",
    ]
      .filter(Boolean)
      .join("\n"),
  setupFailed: "Could not finish building the judge rooms. Nothing was deleted; run /el judge-rooms again in a minute.",
  setupFailedAt: (step: string, code: string) => `Could not finish building the judge rooms: Discord refused "${step}" (${code}). Run /el judge-rooms again once that is fixed.`,
};
