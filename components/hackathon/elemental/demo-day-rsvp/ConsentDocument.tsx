import { PassionSeedWordmark } from "@/components/hackathon/PassionSeedWordmark";
import { EL } from "@/components/hackathon/poster/elemental/brand";

/**
 * The consent a parent reads before signing, written as an official document
 * (Angpao, 2026-12-09: "a document like terms and conditions", "more official,
 * put the PassionSeed logo in it"). DRAFT wording by Claude, from decided facts;
 * Angpao to approve. The signature the parent draws under it is the consent.
 */
type Clause = { heading: string; body: string };

export function consentClauses(): Clause[] {
  return [
    {
      heading: "ข้อ 1 รายละเอียดงาน",
      body: "PassionSeed เป็นผู้จัดงาน Demo Day ของโครงการ The Next Decade: Elemental Hackathon ในวันเสาร์ที่ 12 ธันวาคม พ.ศ. 2569 ณ อาคาร CSII จุฬาลงกรณ์มหาวิทยาลัย นักเรียนเข้าเตรียมบูธได้ตั้งแต่เวลา 11.00 น. งานเริ่มเวลา 13.00 น. และสิ้นสุดเวลา 17.00 น.",
    },
    {
      heading: "ข้อ 2 การเดินทาง",
      body: "ผู้ปกครองและนักเรียนเป็นผู้รับผิดชอบการเดินทางไปและกลับจากสถานที่จัดงาน ผู้จัดงานมิได้จัดบริการรับส่ง",
    },
    {
      heading: "ข้อ 3 การดูแลนักเรียน",
      body: "ผู้จัดงานดูแลนักเรียนภายในพื้นที่จัดงานตลอดระยะเวลาของงาน ก่อนนักเรียนเดินทางมาถึงและภายหลังนักเรียนออกจากพื้นที่จัดงาน นักเรียนอยู่ในความดูแลของผู้ปกครอง ผู้จัดงานจัดอาหารว่างและเครื่องดื่มไว้ให้ ส่วนอาหารมื้อหลักนักเรียนเป็นผู้จัดเตรียมเอง ทั้งนี้ นักเรียนตกลงปฏิบัติตามคำแนะนำของผู้จัดงานและระเบียบของสถานที่จัดงาน",
    },
    {
      heading: "ข้อ 4 สุขภาพและเหตุฉุกเฉิน",
      body: "หากนักเรียนเจ็บป่วยหรือเกิดเหตุฉุกเฉินระหว่างงาน ผู้จัดงานจะแจ้งผู้ปกครองทางหมายเลขโทรศัพท์ที่ระบุไว้ในหนังสือนี้โดยเร็ว และให้การช่วยเหลือเบื้องต้นตามความเหมาะสม ผู้ปกครองตกลงแจ้งโรคประจำตัวหรือการแพ้อาหารของนักเรียน (ถ้ามี) ต่อผู้จัดงานทาง events@passionseed.org ก่อนวันจัดงาน",
    },
    {
      heading: "ข้อ 5 การถ่ายภาพและวิดีโอ",
      body: "ภายในงานมีการบันทึกภาพนิ่งและภาพเคลื่อนไหว ผู้ปกครองเลือกให้หรือไม่ให้ความยินยอมในการใช้ภาพของนักเรียนในสื่อของ PassionSeed ได้ในช่องท้ายหนังสือนี้ หากไม่ให้ความยินยอม นักเรียนจะได้รับสติกเกอร์ \"ขอไม่ถ่ายภาพ\" และผู้จัดงานจะไม่เผยแพร่ภาพที่ระบุตัวนักเรียนได้",
    },
    {
      heading: "ข้อ 6 ข้อมูลส่วนบุคคล",
      body: "ผู้จัดงานเก็บรวบรวมชื่อ ความสัมพันธ์กับนักเรียน หมายเลขโทรศัพท์ และลายมือชื่อของผู้ปกครอง ตลอดจนวันและเวลาที่ลงนาม เพื่อใช้ในการจัดงาน การดูแลความปลอดภัยของนักเรียน และเป็นหลักฐานการให้ความยินยอมเท่านั้น ข้อมูลดังกล่าวเข้าถึงได้เฉพาะเจ้าหน้าที่ผู้รับผิดชอบ และจะถูกลบภายหลังวันที่ 31 มีนาคม พ.ศ. 2570 ผู้ปกครองขอเข้าถึง แก้ไข หรือลบข้อมูลได้ทาง events@passionseed.org",
    },
    {
      heading: "ข้อ 7 การถอนความยินยอม",
      body: "ผู้ปกครองถอนความยินยอมได้ก่อนวันจัดงาน โดยแจ้งเป็นลายลักษณ์อักษรทาง events@passionseed.org หรือให้นักเรียนแก้ไขคำตอบเป็น \"ไม่มา\" ในแบบฟอร์ม",
    },
  ];
}

/** The document as a sheet of paper: the one surface on the page. */
export function ConsentDocument({ studentName, teamName }: { studentName: string; teamName: string }) {
  return (
    <article
      className="space-y-5 bg-white px-5 py-7 text-[15px] leading-[1.75] sm:px-8 sm:py-9"
      style={{ color: EL.ink, boxShadow: "0 1px 2px rgba(29,33,31,.08), 0 8px 24px rgba(29,33,31,.08)" }}
      aria-label="หนังสือให้ความยินยอมของผู้ปกครอง"
    >
      <header className="flex flex-col items-center gap-3 text-center">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/passion-seed-logo-84.png" alt="" width={42} height={42} />
          <PassionSeedWordmark height={22} style={{ color: EL.ink }} />
        </div>
        <h3 className="text-lg font-semibold">หนังสือให้ความยินยอมของผู้ปกครอง</h3>
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          การเข้าร่วมงาน Demo Day โครงการ The Next Decade: Elemental Hackathon
        </p>
      </header>
      <p className="indent-10">
        ข้าพเจ้าผู้ลงนามท้ายหนังสือนี้ ในฐานะผู้ปกครองของ {studentName} สมาชิกทีม {teamName} ได้อ่านและทำความเข้าใจข้อความในหนังสือฉบับนี้โดยตลอดแล้ว
        ขอให้ความยินยอมให้นักเรียนเข้าร่วมงานภายใต้เงื่อนไขดังต่อไปนี้
      </p>
      {consentClauses().map((c) => (
        <section key={c.heading} className="space-y-1">
          <h4 className="font-semibold">{c.heading}</h4>
          <p className="indent-10">{c.body}</p>
        </section>
      ))}
      <p className="indent-10">
        ข้าพเจ้าขอรับรองว่าเป็นผู้ปกครองของนักเรียนข้างต้น และให้ความยินยอมด้วยความสมัครใจ จึงได้ลงลายมือชื่อไว้เป็นหลักฐานด้านล่างนี้
      </p>
    </article>
  );
}
