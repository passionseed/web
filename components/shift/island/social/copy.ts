/**
 * Words for the island's people strip and the daily DM switch
 * (20261130120000_shift_quest_social). Thai first, short, no em dashes, no
 * pressure: no streak, no "you missed", no names. Every string is DRAFT until
 * the three-model Thai review in the root AGENTS.md.
 */
export const SOCIAL = {
  /** DRAFT: the pill under the chip that opens the peer check. n is 1 to 20. */
  peerWaiting: (n: number) => `👀 เพื่อนรอ ${n} งาน`,
  /** DRAFT: its accessible name. */
  peerWaitingLabel: (n: number) => `งานของเพื่อนบนเกาะรอให้ช่วยเช็ก ${n} งาน เปิดช่วยเพื่อนเช็ก`,
  /** DRAFT: a peer check landed on the viewer's work today. Opens the board. */
  checkedToday: "✅ เพื่อนเช็กงานคุณแล้ว",
  checkedTodayLabel: (n: number) => `วันนี้มีเพื่อนเช็กงานของคุณ ${n} ครั้ง เปิดกระดานเควสต์`,
  /** DRAFT: on the viewer's own waiting quest tile, once a mentor opened its review page. No name. */
  mentorSeen: "พี่เลี้ยงเห็นงานแล้ว",
  /** DRAFT: on the viewer's own waiting quest tile, with the number of visible peer checks. */
  peerChecked: (n: number) => `เพื่อนเช็กแล้ว ${n}`,
  /** DRAFT: the daily DM's switch line in the ตั้งค่า fold (MENU.on / MENU.off at its end). */
  dailySetting: "สรุปเกาะทาง DM วันละครั้ง",
  /** DRAFT: after a change. */
  dailySaved: {
    on: "เปิดแล้ว บอทจะส่งสรุปเกาะวันละครั้ง ในวันที่ยังไม่ได้แวะเกาะ",
    off: "ปิดแล้ว บอทจะไม่ส่งสรุปเกาะรายวัน เปิดใหม่ได้ในตั้งค่า",
  },
  /** DRAFT: the small pill shown after arriving from the daily DM's link (?src=reminder), with a one-tap off. */
  fromDm: "มาจาก DM สรุปเกาะ",
  fromDmOff: "ปิด DM นี้",
  fromDmOffLabel: "ปิด DM สรุปเกาะรายวัน",
} as const;
