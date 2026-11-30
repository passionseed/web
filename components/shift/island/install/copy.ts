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
} as const;
