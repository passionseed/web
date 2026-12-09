import { EL } from "@/components/hackathon/poster/elemental/brand";
import { DEMO_DAY } from "@/lib/hackathon/elemental/demo-day-rsvp";

/**
 * The agreement a parent reads before signing (Angpao, 2026-12-09: "a document
 * like terms and conditions, not just the picture and video"). DRAFT wording by
 * Claude, from the decided facts; Angpao to approve. The drawn signature under it
 * is the consent.
 */
type Section = { heading: string; body: string[] };

export function consentSections(studentName: string): Section[] {
  return [
    {
      heading: "1. รายละเอียดงาน",
      body: [
        `งาน Demo Day ของโครงการ The Next Decade: Elemental Hackathon จัดโดย PassionSeed วันเสาร์ที่ 12 ธันวาคม 2569 ณ ตึก CSII จุฬาลงกรณ์มหาวิทยาลัย`,
        `นักเรียนมาเตรียมบูธได้ตั้งแต่เวลา ${DEMO_DAY.prepFrom} น. งานเริ่มเวลา ${DEMO_DAY.startAt} น. และจบเวลา 17:00 น.`,
      ],
    },
    {
      heading: "2. การเดินทาง",
      body: ["การเดินทางไปและกลับจากงานเป็นความรับผิดชอบของผู้ปกครองและนักเรียน PassionSeed ไม่ได้จัดรถรับส่ง"],
    },
    {
      heading: "3. การดูแลนักเรียน",
      body: [
        "ทีมงาน PassionSeed ดูแลนักเรียนภายในพื้นที่งานระหว่างเวลางาน ก่อนมาถึงงานและหลังออกจากพื้นที่งาน นักเรียนอยู่ในความดูแลของผู้ปกครอง",
        "มีขนมและเครื่องดื่มให้ระหว่างงาน อาหารมื้อหลักนักเรียนเตรียมมาเองหรือหาซื้อเอง",
        "นักเรียนปฏิบัติตามคำแนะนำของทีมงานและกฎของสถานที่",
      ],
    },
    {
      heading: "4. สุขภาพและเหตุฉุกเฉิน",
      body: [
        "หากนักเรียนไม่สบายหรือเกิดเหตุฉุกเฉินระหว่างงาน ทีมงานจะติดต่อผู้ปกครองตามเบอร์โทรที่ให้ไว้ในหน้านี้ทันที และช่วยเหลือเบื้องต้นจนผู้ปกครองรับทราบ",
        "หากนักเรียนมีโรคประจำตัวหรือแพ้อาหาร แจ้งทีมงานได้ที่ events@passionseed.org ก่อนวันงาน",
      ],
    },
    {
      heading: "5. การถ่ายภาพและวิดีโอ",
      body: [
        "ในงานมีการถ่ายภาพและวิดีโอ ผู้ปกครองเลือกได้ในช่องด้านล่างว่ายินยอมให้ใช้ภาพและวิดีโอของนักเรียนในสื่อของ PassionSeed หรือไม่ ถ้าไม่ยินยอม นักเรียนจะได้สติกเกอร์ \"ขอไม่ถ่ายภาพ\" และทีมงานจะไม่ใช้ภาพที่เห็นนักเรียนชัดเจน",
      ],
    },
    {
      heading: "6. ข้อมูลส่วนบุคคล",
      body: [
        "PassionSeed เก็บชื่อผู้ปกครอง ความสัมพันธ์ เบอร์โทร ลายเซ็น และเวลาที่เซ็นในหน้านี้ เพื่อจัดงาน ดูแลความปลอดภัยของนักเรียน และเป็นหลักฐานความยินยอม",
        "ข้อมูลนี้เห็นได้เฉพาะทีมงานที่ดูแลงาน และจะลบหลังวันที่ 31 มีนาคม 2570 ขอดู แก้ไข หรือลบข้อมูลได้ที่ events@passionseed.org",
      ],
    },
    {
      heading: "7. การถอนความยินยอม",
      body: ["ผู้ปกครองถอนความยินยอมได้ก่อนวันงาน โดยแจ้งที่ events@passionseed.org หรือให้นักเรียนเปลี่ยนคำตอบเป็น \"ไม่มา\" ในแบบฟอร์ม"],
    },
    {
      heading: "การยินยอม",
      body: [
        `ข้าพเจ้าเป็นผู้ปกครองของ ${studentName} ได้อ่านและเข้าใจข้อตกลงข้างต้นทั้งหมด และยินยอมให้นักเรียนเข้าร่วมงาน Demo Day ตามรายละเอียดนี้ ลายเซ็นที่ข้าพเจ้าเซ็นด้วยมือด้านล่างถือเป็นการลงลายมือชื่อยินยอม`,
      ],
    },
  ];
}

export function ConsentDocument({ studentName, teamName }: { studentName: string; teamName: string }) {
  return (
    <article
      className="max-h-[60vh] space-y-4 overflow-y-auto rounded-xl bg-white p-4 text-[15px] leading-relaxed sm:p-5"
      style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}22` }}
      aria-label="ข้อตกลงและความยินยอมของผู้ปกครอง"
      tabIndex={0}
    >
      <header className="space-y-1">
        <h3 className="text-lg font-semibold">หนังสือแสดงความยินยอมของผู้ปกครอง</h3>
        <p style={{ color: EL.inkSoft }}>
          งาน Demo Day · The Next Decade: Elemental Hackathon · นักเรียน {studentName} · ทีม {teamName}
        </p>
      </header>
      {consentSections(studentName).map((s) => (
        <section key={s.heading} className="space-y-1">
          <h4 className="font-semibold">{s.heading}</h4>
          {s.body.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
