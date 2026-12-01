import { ElementalParentForm, type ParentDecision } from "./ElementalParentForm";
import { Muted, Notice, Page } from "./ui";
import { ELEMENTAL, thaiDayRange } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { HAND_IN_TH, type ParentState } from "@/lib/hackathon/elemental/research";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";

const EYEBROW = `${ELEMENTAL.series} · ${ELEMENTAL.edition}`;

function decisionOf(state: ParentState): ParentDecision | null {
  return state === "agreed" || state === "declined" || state === "withdrawn" ? state : null;
}

/** The parent's page body. Also used by the demo at /hackathon/elemental/parent/demo. */
export function ParentView({
  who,
  fullName,
  state,
  research,
  linkUntil,
  formId,
  demo,
}: {
  who: string;
  fullName: string;
  state: ParentState;
  research: boolean | null;
  /** When this link stops working, for copy: "15 ธ.ค." */
  linkUntil: string | null;
  /** Binds the form to the link this page was opened from (parent-session.ts, parentFormId). Unset in the demo. */
  formId?: string;
  demo?: boolean;
}) {
  if (state === "not_needed") {
    return (
      <Page eyebrow={EYEBROW} title="ไม่ต้องใช้ลิงก์นี้แล้วค่ะ">
        <p>{who} อายุครบ 20 ปีแล้ว จึงไม่ต้องให้ผู้ปกครองยืนยันค่ะ</p>
      </Page>
    );
  }

  return (
    <Page eyebrow={EYEBROW} title={`ขอความยินยอมจากผู้ปกครองของ ${who}`}>
      <ElementalParentForm
        decision={decisionOf(state)}
        research={state === "agreed" ? research === true : null}
        nickname={who}
        fullName={fullName}
        linkUntil={linkUntil}
        formId={formId ?? ""}
        demo={demo}
      >
        <p className="text-[15px] leading-relaxed">
          {fullName} ({who}) สมัครและจ่ายค่าเข้าร่วม {ELEMENTAL.series} {ELEMENTAL.edition} Hackathon ของ PassionSeed
          แล้ว งานจัดวันที่ {thaiDayRange()} {ELEMENTAL.venueTh} นักเรียนทำโปรเจกต์เป็นทีมเพื่อแก้ปัญหาจริง
        </p>
        <p className="text-[15px] leading-relaxed">
          {who} อายุยังไม่ถึง 20 ปี เราจึงขอความยินยอมจากผู้ปกครองด้วยค่ะ ระหว่างรอ {who} เข้า Discord
          และเวิร์กช็อปได้ตามปกติ ทีมจะส่งผลงานได้เมื่อทุกคนในทีมทำขั้นก่อนเริ่มครบ ซึ่งรวมความยินยอมของผู้ปกครองด้วย
          ส่งผลงานภายใน {HAND_IN_TH} ค่ะ
        </p>
        <Notice title={ELEMENTAL_NOTICE.title} rows={ELEMENTAL_NOTICE.rows} />
      </ElementalParentForm>
      <Muted>มีคำถาม ทักไลน์ {SHIFT_PAYMENT.lineId} ได้เลยค่ะ</Muted>
    </Page>
  );
}
