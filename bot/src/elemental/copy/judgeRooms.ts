/**
 * Judge rooms (features/judgerooms.ts): the /el judge-rooms setup answer,
 * the "call next team" button in each judge room's chat, and its answers.
 * Thai first, short, no em dashes. Counts only, never a student's name.
 * Every Thai line waits for a native review before the event ([TH-REVIEW]).
 */

export const JUDGE = {
  // Names in Discord. Setup finds rooms by these names, so renaming one makes setup build a new one.
  categoryName: "⚖️ Judging",
  judgeRoomName: (n: number) => `⚖️ Judge ${n}`,
  waitingRoomName: (n: number) => `⏳ Waiting ${n}`,
  /** The Discord role, by name, that may enter judge rooms and press the button (Angpao, 2026-12-07). */
  staffRoleName: "staff",

  setupDescription: "Host: build the judge rooms and their waiting rooms, with the call-next-team button",
  optRooms: "How many judge rooms (default 6)",

  // [TH-REVIEW] the button message in each judge room's chat (not pinned: Discord refuses pins in a voice room's chat). Students can't read this chat.
  panel: (n: number, waitingId: string) =>
    [
      `**ห้องกรรมการ ${n}** · ห้องรอ: <#${waitingId}>`,
      "กดปุ่มด้านล่างเพื่อเรียกทีมถัดไป:",
      "1. ทุกคนในห้องนี้ที่ไม่ใช่กรรมการหรือ Staff จะถูกตัดออกจากห้องเสียง",
      `2. ทุกคนใน <#${waitingId}> จะถูกย้ายเข้ามาในห้องนี้`,
      "นักเรียนเห็นห้องนี้ แต่เข้าเองไม่ได้ และอ่านแชทนี้ไม่ได้",
    ].join("\n"),
  nextButton: "เรียกทีมถัดไป",

  // [TH-REVIEW] private answers to the person who pressed.
  notAllowed: "ปุ่มนี้กดได้เฉพาะกรรมการ, Staff และ Host",
  notJudgeRoom: "ปุ่มนี้ใช้ไม่ได้แล้ว ให้ Host พิมพ์ /el judge-rooms อีกครั้ง",
  busy: "กำลังเรียกทีมอยู่ รอสักครู่แล้วค่อยกดใหม่",
  cooldown: (seconds: number) => `เพิ่งเรียกทีมไป รออีก ${seconds} วินาทีแล้วค่อยกดใหม่ (กันกดซ้ำแล้วตัดทีมที่เพิ่งเข้ามา)`,
  noMovePermission: "บอทไม่มีสิทธิ์ Move Members ให้ Host เพิ่มสิทธิ์นี้ให้บทบาทของบอทก่อน",
  done: (out: number, moved: number, failed: number) =>
    [
      `ตัดออก ${out} คน · ย้ายเข้ามา ${moved} คน`,
      moved === 0 ? "ยังไม่มีใครอยู่ในห้องรอ" : null,
      failed > 0 ? `ย้ายไม่สำเร็จ ${failed} คน ลองกดอีกครั้ง หรือให้ Staff ลากเข้ามาเอง` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  /** One line in the judge room chat so the other judges see it; a mention there never pings. */
  pressedBy: (userId: string, out: number, moved: number) => `<@${userId}> เรียกทีมถัดไป: ตัดออก ${out} คน, ย้ายเข้ามา ${moved} คน`,
  kickReason: (n: number) => `Elemental judge room ${n}: next team called`,
  moveReason: (n: number) => `Elemental judge room ${n}: called in from the waiting room`,

  // Setup answers (Host only), in English like the other staff tools' setup lines.
  noPaidRole: "Set the Paid role in elemental_settings first: the rooms are built around it.",
  missingBotPermissions: (names: string[]) => `The bot's server role is missing: ${names.join(", ")}. Add them and run /el judge-rooms again.`,
  setupDone: (o: { rooms: number; created: number; fixed: number; posted: number; staffRole: boolean; judgeRole: boolean }) =>
    [
      `Judge rooms ready: ${o.rooms} judge rooms and ${o.rooms} waiting rooms in "${JUDGE.categoryName}".`,
      `Created ${o.created} channel(s), reset permissions on ${o.fixed}, posted ${o.posted} new button(s).`,
      o.judgeRole ? null : "Warning: no Judge role is set in elemental_settings, so only Host (and Staff) can enter and press.",
      o.staffRole ? null : 'Warning: no Discord role named "Staff" was found, so only Judge and Host can enter and press.',
      "Run it again any time: it fixes locks and missing buttons without making duplicates.",
    ]
      .filter(Boolean)
      .join("\n"),
  setupFailedAt: (step: string, code: string) =>
    `Stopped at "${step}" (Discord error ${code}). Everything before that step is done and nothing was deleted; fix the cause and run /el judge-rooms again to carry on.`,
  setupFailed: "Could not finish building the judge rooms. Nothing was deleted; run /el judge-rooms again in a minute.",
};
