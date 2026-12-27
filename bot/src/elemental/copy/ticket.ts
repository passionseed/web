/**
 * The "contact staff" ticket copy (Big, 2026-12-05). Functional placeholders:
 * every Thai line waits for a native review ([TH-REVIEW]). A ticket room is
 * seen by the person who opened it and the whole staff team, never by one
 * adult alone, so the copy says so.
 */
export const TICKET = {
  // [TH-REVIEW] the button under the #start-here welcome (max 80 characters).
  button: "ติดต่อทีมงาน",
  // [TH-REVIEW] the button under the first message in a ticket room.
  closeButton: "ปิดห้องนี้",
  // [TH-REVIEW] the ticket room's topic (max 1024 characters).
  topic: "ห้องคุยกับทีมงาน เห็นเฉพาะคนที่เปิดห้องกับทีมงานทั้งทีม",
  // [TH-REVIEW] the first message in a new ticket room: pings the person and the Host role.
  welcome: (userId: string, hostRoleId: string) =>
    [
      `<@${userId}> ห้องนี้เห็นแค่คุณกับทีมงานทั้งทีม พิมพ์เรื่องที่อยากถามหรืออยากแจ้งได้เลย ทีมงานจะตอบในห้องนี้`,
      `คุยเสร็จแล้วกด "ปิดห้องนี้" ได้ <@&${hostRoleId}>`,
    ].join("\n"),
  // [TH-REVIEW] private answers to the person who pressed the button.
  opened: (channelId: string) => `เปิดห้องคุยกับทีมงานให้แล้ว: <#${channelId}>`,
  existing: (channelId: string) => `คุณมีห้องคุยกับทีมงานอยู่แล้ว: <#${channelId}>`,
  unavailable: "ตอนนี้ยังเปิดห้องไม่ได้ ถามทีมงานในช่อง #ถามทีมงาน ได้เลย",
  notTicket: "ปุ่มนี้ใช้ได้ในห้องคุยกับทีมงานเท่านั้น",
  closeNotAllowed: "ปิดห้องนี้ได้เฉพาะคนที่เปิดห้องหรือทีมงาน",
  closed: 'ปิดห้องแล้ว ถ้ามีเรื่องอีก กดปุ่ม "ติดต่อทีมงาน" ใน #start-here ได้เลย',
  // [TH-REVIEW] posted in the room when it closes; only staff still see the room.
  closedNote: (userId: string) => `ปิดห้องแล้ว (กดโดย <@${userId}>) ทีมงานยังอ่านย้อนหลังได้`,
} as const;
