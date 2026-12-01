import { ElementalParentForm, type ParentDecision } from "./ElementalParentForm";
import { Muted, Notice, Page } from "./ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, thaiDayRange } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { parentSummaryRows } from "@/lib/hackathon/elemental/parent-summary";
import { ADULT_AGE } from "@/lib/hackathon/elemental/registration";
import { HAND_IN_TH, type ParentState } from "@/lib/hackathon/elemental/research";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";

const EYEBROW = `${ELEMENTAL.series} · ${ELEMENTAL.edition}`;

function decisionOf(state: ParentState): ParentDecision | null {
  return state === "agreed" || state === "declined" || state === "withdrawn" ? state : null;
}

/** The key facts as a compact list: the same rows as the email (parent-summary.ts). */
function Summary({ who }: { who: string }) {
  return (
    <dl className="divide-y rounded-2xl px-4 sm:px-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}26`, borderColor: `${EL.ink}1a` }}>
      {parentSummaryRows(who).map((row) => (
        <div key={row.label} className="space-y-0.5 py-3 text-[15px] leading-relaxed" style={{ borderColor: `${EL.ink}1a` }}>
          <dt className="font-semibold">{row.label}</dt>
          <dd>{row.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Everything a parent may want before or after deciding, folded behind
 * "อ่านรายละเอียดทั้งหมด": the event in full, what holds up the hand-in, and
 * the whole PDPA notice. Folded, never cut (Big, 2026-12-01).
 */
function Details({ who, fullName }: { who: string; fullName: string }) {
  return (
    <>
      <p className="text-[15px] leading-relaxed">
        {fullName} ({who}) สมัครและจ่ายค่าเข้าร่วม {ELEMENTAL.series} {ELEMENTAL.edition} Hackathon ของ PassionSeed แล้ว
        งานจัดวันที่ {thaiDayRange()} {ELEMENTAL.venueTh} นักเรียนทำโปรเจกต์เป็นทีมเพื่อแก้ปัญหาจริงค่ะ
      </p>
      <p className="text-[15px] leading-relaxed">
        {who} อายุยังไม่ถึง {ADULT_AGE} ปี เราจึงขอความยินยอมจากผู้ปกครองด้วยค่ะ ระหว่างรอ {who} เข้า Discord
        และเวิร์กช็อปได้ตามปกติ ทีมจะส่งผลงานได้เมื่อทุกคนในทีมทำขั้นก่อนเริ่มครบ ซึ่งรวมความยินยอมของผู้ปกครองด้วย
        ส่งผลงานภายใน {HAND_IN_TH} ค่ะ
      </p>
      <Notice title={ELEMENTAL_NOTICE.title} rows={ELEMENTAL_NOTICE.rows} />
    </>
  );
}

/** The parent's page body. Also used by the demo at /hackathon/elemental/parent/demo. */
export function ParentView({
  who,
  fullName,
  signerName,
  state,
  research,
  linkUntil,
  formId,
  demo,
}: {
  who: string;
  fullName: string;
  /** The parent's name as given at sign-up, which the page signs with unless the parent changes it. */
  signerName: string | null;
  state: ParentState;
  /** The parent's research answer: null when not answered. */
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
        <p>
          {who} อายุครบ {ADULT_AGE} ปีแล้ว จึงไม่ต้องให้ผู้ปกครองยืนยันค่ะ
        </p>
      </Page>
    );
  }

  return (
    <Page eyebrow={EYEBROW} title={`ขอความยินยอมจากผู้ปกครองของ ${who}`}>
      <ElementalParentForm
        decision={decisionOf(state)}
        research={research}
        nickname={who}
        fullName={fullName}
        signerName={signerName}
        linkUntil={linkUntil}
        formId={formId ?? ""}
        intro={
          <>
            <p className="text-[17px] leading-relaxed">
              {fullName} ({who}) สมัครงานนี้แล้ว และกำลังรอความยินยอมจากผู้ปกครองค่ะ
            </p>
            <Summary who={who} />
          </>
        }
        demo={demo}
      >
        <Details who={who} fullName={fullName} />
      </ElementalParentForm>
      <Muted>มีคำถาม ทักไลน์ {SHIFT_PAYMENT.lineId} ได้เลยค่ะ</Muted>
    </Page>
  );
}
