/**
 * Words for the island's people strip and the daily DM switch
 * (20261130120000_shift_quest_social). Thai first, short, no em dashes, no
 * pressure: no streak, no "you missed", no names. Thai reviewed 2026-11-30.
 */
export const SOCIAL = {
  /** the pill under the chip that opens the peer check. n is 1 to 20. */
  peerWaiting: (n: number) => `👀 งานเพื่อนรอเช็ก ${n} งาน`,
  /** its accessible name. */
  peerWaitingLabel: (n: number) => `งานของเพื่อนบนเกาะรอให้ช่วยเช็ก ${n} งาน เปิดหน้าช่วยเพื่อนเช็กงาน`,
  /** a peer check landed on the viewer's work today. Opens the board. */
  checkedToday: "✅ มีเพื่อนเช็กงานของคุณแล้ว",
  checkedTodayLabel: (n: number) => `วันนี้มีเพื่อนเช็กงานของคุณ ${n} ครั้ง เปิดกระดานเควสต์`,
  /** on the viewer's own waiting quest tile, once a mentor opened its review page. No name. */
  mentorSeen: "พี่เลี้ยงเห็นงานแล้ว",
  /** on the viewer's own waiting quest tile, with the number of visible peer checks. */
  peerChecked: (n: number) => `เพื่อนเช็กแล้ว ${n} ครั้ง`,
  /** the daily DM's switch line in the ตั้งค่า fold (MENU.on / MENU.off at its end). */
  dailySetting: "สรุปเกาะทาง DM วันละครั้ง",
  /** after a change. */
  dailySaved: {
    on: "เปิดแล้ว บอทจะส่งสรุปเกาะทาง DM วันละครั้ง วันที่คุณแวะเกาะแล้วจะไม่ส่ง",
    off: "ปิดแล้ว บอทจะไม่ส่งสรุปเกาะทาง DM เปิดใหม่ได้ในตั้งค่า",
  },
  /** the small pill shown after arriving from the daily DM's link (?src=reminder), with a one-tap off. */
  fromDm: "มาจาก DM สรุปเกาะ",
  fromDmOff: "ปิด DM นี้",
  fromDmOffLabel: "ปิด DM สรุปเกาะรายวัน",
} as const;
