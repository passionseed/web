/**
 * The home-screen install nudge (2026-11-29; Thai reviewed 2026-11-30). The
 * icon opens บันทึกวันนี้ (start_url ?do=today). Thai first, short, no em
 * dashes. iOS labels follow Thai iOS ("แชร์", "เพิ่มไปยังหน้าจอโฮม"); Android
 * Chrome says "ติดตั้งแอป" or "เพิ่มลงในหน้าจอหลัก" depending on version.
 */
export const INSTALL = {
  title: "เก็บเกาะไว้บนหน้าจอโทรศัพท์",
  body: "แตะไอคอนเดียวก็เปิดเกาะและเขียนบันทึกวันนี้ได้ ไม่ต้องหาลิงก์ใน Discord",
  install: "เพิ่มไปยังหน้าจอโฮม",
  later: "ไว้ทีหลัง",
  close: "ปิด",
  ios: {
    steps: [
      "แตะปุ่มแชร์ (สี่เหลี่ยมมีลูกศรชี้ขึ้น) ถ้าไม่เห็น แตะ ⋯ ก่อน",
      "เลือก \"เพิ่มไปยังหน้าจอโฮม\" แล้วแตะ \"เพิ่ม\"",
    ],
    fromApp: "ถ้าเปิดอยู่ในแอปอื่น คัดลอกลิงก์ไปเปิดใน Safari ก่อน",
  },
  android: {
    steps: ["แตะ ⋮ มุมขวาบนของ Chrome", "เลือก \"ติดตั้งแอป\" หรือ \"เพิ่มลงในหน้าจอหลัก\""],
  },
  inApp: {
    body: "เบราว์เซอร์ในแอปนี้เพิ่มเกาะลงหน้าจอไม่ได้ คัดลอกลิงก์ แล้วเปิดใน Safari หรือ Chrome",
  },
  copy: "คัดลอกลิงก์",
  copied: "คัดลอกแล้ว",
  copyFailed: "คัดลอกไม่ได้ กดค้างที่ลิงก์เพื่อคัดลอกเอง",
  /**
   * The install wall on a phone (InstallGate, 2026-11-30): the island opens
   * from its icon, so the browser shows the install step first. Statements,
   * no guilt words. New, for review.
   */
  gate: {
    heading: "ติดตั้งเกาะไว้บนหน้าจอ",
    body: "บนโทรศัพท์ เกาะเปิดจากไอคอนบนหน้าจอ ติดตั้งครั้งเดียว แล้วแตะไอคอนเข้าเกาะได้ทุกวัน",
    install: "ติดตั้งเกาะ",
    menuLead: "ไม่มีปุ่มติดตั้ง ใช้เมนูของเบราว์เซอร์แทน",
    /** Chrome's own menu label, drawn in the picture. */
    menuItem: "ติดตั้งแอป",
    customTab: "ถ้าเปิดจากแอปอื่นแล้วเมนูไม่มี \"ติดตั้งแอป\" แตะ ⋮ แล้วเลือก \"เปิดใน Chrome\" ก่อน",
    alreadyInstalled: "ติดตั้งไว้แล้ว เปิดจากไอคอนบนหน้าจอได้เลย",
    installed: {
      heading: "เปิดจากไอคอนบนหน้าจอ",
      body: (name: string) => `ไอคอน "${name}" อยู่บนหน้าจอโทรศัพท์แล้ว แตะเพื่อเข้าเกาะ`,
    },
    inApp: {
      heading: "เปิดเกาะใน Chrome",
      body: "เบราว์เซอร์ในแอปนี้ติดตั้งเกาะไม่ได้ เปิดใน Chrome แล้วติดตั้งจากที่นั่น",
      open: "เปิดใน Chrome",
      copyHint: "ถ้าปุ่มไม่ทำงาน คัดลอกลิงก์ไปวางใน Chrome",
    },
    otherBrowser: "เบราว์เซอร์นี้อาจไม่มีปุ่มติดตั้ง เปิดใน Chrome จะง่ายกว่า",
    /**
     * The quiet link at the bottom of every wall screen (2026-12-01): into
     * the island in this browser for a day, then the wall offers the install
     * again. Thai reviewed 2026-12-01 (Gemini, Cursor, Codex): no problems
     * found; "ติดตั้งไม่ได้" framing rejected as a fail state.
     */
    skip: "เล่นในเบราว์เซอร์ไปก่อน",
    ios: {
      inAppHeading: "เปิดเกาะใน Safari",
    },
  },
} as const;
