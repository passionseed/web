/**
 * The board-note contact filter and person-line cut (note-redaction.ts): the
 * forms the #539 review found piiKind missing, and everyday notes that must
 * still show.
 */
import { holdsContact, stripPersonLines } from "../note-redaction";

describe("holdsContact", () => {
  it.each([
    "ไลน์ไอดี: somchai99",
    "LINE mint2010",
    "ไอจีของน้อง mint.2010",
    "ig ของพี่: somchai",
    "discord ของน้อง mint_2010",
    "ดิสคอร์ด: mint_2010",
    "fb สมชาย ใจดี",
    "เฟสบุ๊ค สมชาย ใจดี",
    "เบอร์ 81 234 5678",
    "อีเมล mint2010 แอท จีเมล",
    "mint2010 at gmail dot com",
    "โทร ๐๘๑๒๓๔๕๖๗๘",
    "ทักมาที่ @mint2010",
    "ติดต่อ 0812345678",
    "ＬＩＮＥ mint",
    // The Island lead's second round (#539 review).
    "ทักมาที่ l i n e : mint2010",
    "เบอร์ศูนย์แปดหนึ่ง สองสามสี่ ห้าหกเจ็ดแปด",
    "เฟส: สมชาย ใจดี",
    "แอดเฟส สมชาย ใจดี",
    "ยูสเซอร์ mint_2010",
    "บ้านเลขที่ 12/3 ซอยสุขุมวิท 21",
    "ไอดี f.b. ไม่ใช่ แต่ i.g. ใช่",
    "username: somchai",
    "บ้านอยู่ ถ.พหลโยธิน 5",
    "LI\u200bNE: x",
  ])("holds %s", (text) => {
    expect(holdsContact(text)).toBe(true);
  });

  it.each([
    "แม่ค้าในตลาดนัดที่ต้องรองน้ำใช้เอง",
    "ขายของออนไลน์ผ่านเพจ",
    "ตอนนี้ใช้แบบออฟไลน์",
    "เมล็ดพันธุ์ผักที่ร้านขาย",
    "นักเรียนใช้มือถือหาข้อมูลก่อนสอบ",
    "ไอเดีย: แอปเช็กคุณภาพน้ำ",
    "ราคา 20 30 50 บาท",
    "เฟสแรกของโปรเจกต์",
    "idea board and deadline",
    "เวลา 10.30-12.00 น.",
    "ทำเองจนเสร็จไหม (ลบคำที่ไม่ใช่): เสร็จ",
    "เฟสสองค่อยทำแอป",
    "ห้ามใช้เก้าอี้พลาสติก",
    "ร้านในซอยแถวโรงเรียนขายน้ำแพง",
    "คนข้ามถนนหน้าโรงเรียนตอนเช้า",
    "ให้ user ลองใช้ 3 คน",
    "คุยกับคนจริง 3 คน สองคนบอกว่าแพง",
    "ลองวันที่ 5/12 ตอนเย็น",
    "AI ช่วยสรุป",
  ])("shows %s", (text) => {
    expect(holdsContact(text)).toBe(false);
  });

  it.each(["ใช้ line chart ดีกว่า", "ทดสอบกับคนที่ใช้มือถือ 10 คน"])("holds %s (a false hold, kept on purpose)", (text) => {
    expect(holdsContact(text)).toBe(true);
  });
});

describe("stripPersonLines", () => {
  it("cuts the template's who and quote lines, and a bare quotation", () => {
    const note = [
      "คนที่ลอง (เป็นคนแบบไหน ไม่ใส่ชื่อ): น้องเมย์ ม.5 ห้อง 2",
      "งานหลักที่ให้ลอง: หาจุดเติมน้ำ",
      'เขาพูดว่า: "ใช้ง่ายดี"',
      '"ชอบมาก"',
      "เราจะแก้: ปุ่มใหญ่ขึ้น",
    ].join("\n");
    expect(stripPersonLines(note)).toBe("งานหลักที่ให้ลอง: หาจุดเติมน้ำ\nเราจะแก้: ปุ่มใหญ่ขึ้น");
  });

  it("cuts the interview and pitch who lines too", () => {
    expect(stripPersonLines("คนที่คุย (เป็นคนแบบไหน ไม่ใส่ชื่อ): ป้าขายผัก\nตอนนี้แก้ยังไง: ซื้อน้ำแกลลอน")).toBe("ตอนนี้แก้ยังไง: ซื้อน้ำแกลลอน");
    expect(stripPersonLines("คนที่ดู (เป็นคนแบบไหน ไม่ใส่ชื่อ): ลุงวิน\nดูจบแล้ว เขาทำอะไร: ขอเบอร์")).toBe("ดูจบแล้ว เขาทำอะไร: ขอเบอร์");
  });

  it("keeps the group lines (กลุ่มคน), which describe no one person", () => {
    expect(stripPersonLines("กลุ่มคน: แม่ค้าในตลาดนัด")).toBe("กลุ่มคน: แม่ค้าในตลาดนัด");
  });
});
