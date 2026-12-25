/**
 * The safety rules for SHIFT High, in one place. Every page that sends a student to meet someone, or a
 * mentor to meet a team, shows these and writes none of its own.
 *
 * The strict rule holds until Big names the adult who checks places: students talk only to family,
 * people at school and people their family knows. It matches the class sheets for January 2027.
 * Every Thai line is a DRAFT until Big rewrites it.
 */

/** Before a student goes to meet, or calls, anyone. */
export const WHO_TO_MEET: readonly string[] = [
  "ตอนนี้คุยได้เฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก",
  "ไปหรือโทรพร้อมเพื่อนในทีมอย่างน้อย 1 คน คุยกับคนในบ้านตัวเอง ทำคนเดียวได้",
  "ก่อนไป บอกที่บ้านว่าไปไหน กี่โมง กับใคร กลับยังไง",
  "ร้านหรือที่ที่ไม่รู้จัก ยังไม่นัด ไม่ไป และไม่โทร รอพี่ตรวจที่นั้นก่อน",
  "รู้สึกไม่ดี ออกมาได้เลย ไม่มีผลกับงานทีม",
];

/** The same rule in one line, for the AI coach. */
export const WHO_TO_MEET_LINE = "ฉันคุยได้เฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก และต้องมีเพื่อนในทีมไปด้วย ห้ามแนะนำให้ไปหาหรือโทรหาคนที่ไม่รู้จัก";

/** When only one student turns up: never one adult and one student alone, by voice or in private chat. */
export const ONE_STUDENT = {
  student: "ถ้าวันนั้นมาคนเดียว ไปคุยในห้องรวมที่มีพี่อยู่ 2 คน หรือพิมพ์คุยใน #คุยกัน-รอบ1 แทน",
  mentor: [
    "มีน้องมาคนเดียว: ไม่เข้าห้องทีมคนเดียว เรียกกลับมาห้องรวมที่มีผู้ใหญ่ 2 คน",
    "ถ้ามีผู้ใหญ่คนเดียว พิมพ์คุยใน #คุยกัน-รอบ1 ห้ามคุยเสียงสองต่อสอง คุยเสียงได้เมื่อมีคนที่สามเข้ามา",
  ],
} as const;

/** Who checks a place before any visit. Big has not picked the adult yet. */
export const CHECKER = "พี่ (fill in)";

/** What a visit to a place adds to WHO_TO_MEET. Every visit waits for CHECKER first. */
export const AT_A_PLACE: readonly string[] = [
  `จะไปดูที่ไหน รอ${CHECKER} ตรวจที่นั้นก่อนทุกครั้ง แม้เป็นที่ที่รู้จัก`,
  "นัดในที่ที่มีคนอื่นอยู่ และในเวลาทำการ",
  "ถึงแล้วบอก กลับแล้วบอก ในห้องของทีม",
  "คุยกับเขาในกลุ่มที่มีพี่อยู่ด้วยเท่านั้น ไม่แลกไลน์ส่วนตัว",
  "ถ้าเขาให้เซ็นหรือให้เงิน บอกว่าขอถามที่บ้านก่อน",
  "ไม่เอาชื่อ เบอร์ หรือข้อมูลส่วนตัวของใครออกมา",
  "ขอก่อนถ่าย อัดเสียง หรือเอ่ยชื่อ",
];
