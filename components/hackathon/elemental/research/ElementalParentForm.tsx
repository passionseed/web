"use client";

import { useState, useTransition, type ReactNode } from "react";
import { CircleCheck, Loader2 } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import {
  changeElementalParentResearch,
  submitElementalParentDecision,
  withdrawElementalParentDecision,
} from "@/app/hackathon/elemental/parent/actions";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { PARENT_AGREE_LABEL } from "@/lib/hackathon/elemental/parent-summary";
import { PARENT_RELATIONSHIPS } from "@/lib/hackathon/elemental/research";
import { ELEMENTAL_NOTICE } from "@/lib/hackathon/elemental/research-notice";

import { ErrorText, Muted, YesNo, fieldClass, fieldStyle, filled, outline, primaryClass } from "./ui";

export type ParentDecision = "agreed" | "declined" | "withdrawn";

const linkButton = "min-h-12 text-sm font-semibold underline underline-offset-4";
const foldClass = "rounded-2xl p-4 text-[15px] leading-relaxed";
const fold = { boxShadow: `inset 0 0 0 1px ${EL.ink}26` } as const;
const summaryClass = "min-h-8 cursor-pointer font-semibold";

/** What the one tap means, set right above the button (Electronic Transactions Act s.9, PDPA s.19). */
function consentStatement(fullName: string, nickname: string): string {
  return `การกดปุ่ม “${PARENT_AGREE_LABEL}” ด้านล่างหมายถึง ท่านยืนยันว่าเป็นผู้ปกครองของ ${fullName} ยินยอมให้ ${nickname} เข้าร่วมงาน และให้ PassionSeed ใช้ข้อมูลเพื่อจัดงานตามรายละเอียดในหน้านี้ค่ะ การกดปุ่มนี้ถือเป็นการลงลายมือชื่ออิเล็กทรอนิกส์ และท่านถอนความยินยอมได้ทุกเมื่อค่ะ`;
}

const RESEARCH_ROW = ELEMENTAL_NOTICE.rows.find((r) => r.lead.startsWith("งานวิจัย"));

function researchLabel(research: boolean | null): string {
  return research === null ? "ยังไม่ได้ตอบ" : research ? "ยินยอม" : "ไม่ยินยอม";
}

/**
 * The optional research question, folded and never pre-selected (Big,
 * 2026-12-01). Before agreeing, the answer goes with the one tap; after, it
 * saves on its own.
 */
function ResearchChoice({
  nickname,
  research,
  onChange,
  disabled,
  after,
}: {
  nickname: string;
  research: boolean | null;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  after: ReactNode;
}) {
  return (
    <details className={foldClass} style={fold}>
      <summary className={summaryClass}>งานวิจัย (ไม่บังคับ): {researchLabel(research)}</summary>
      <div className="space-y-3 pt-3">
        {RESEARCH_ROW?.text && <p>{RESEARCH_ROW.text}</p>}
        <p className="font-semibold">
          ยินยอมให้ใช้คำตอบแบบสอบถามและผลงานของ {nickname} ในงานวิจัยไหมคะ จะใช้ก็ต่อเมื่อ {nickname} ยินยอมด้วยค่ะ
        </p>
        <fieldset disabled={disabled}>
          <YesNo value={research} onChange={onChange} yes="ยินยอม" no="ไม่ยินยอม" label="ยินยอมให้ใช้ในงานวิจัยไหม" />
        </fieldset>
        {after}
      </div>
    </details>
  );
}

/**
 * The parent's page: one tap agrees (Big, 2026-12-01). The parent signs with
 * the name given at sign-up, shown above the button, and may change it and
 * add how they're related; the tap on the button after the statement is the
 * deliberate act, and the server keeps the name, time, IP and browser as the
 * electronic signature's evidence. Research is asked separately, folded,
 * and either answer or none is fine.
 */
export function ElementalParentForm({
  decision: initialDecision,
  research: initialResearch,
  nickname,
  fullName,
  signerName,
  linkUntil,
  formId,
  intro,
  children,
  demo,
}: {
  decision: ParentDecision | null;
  /** The saved research answer: null when not answered. */
  research: boolean | null;
  nickname: string;
  fullName: string;
  /** The parent's name from the sign-up, or null when there is none and they type it. */
  signerName: string | null;
  /** When this link stops working, for copy: "15 ธ.ค." */
  linkUntil: string | null;
  /** Which link this page was opened from; the actions refuse another child's (parent-session.ts). */
  formId: string;
  /** Above the button before deciding: who this is about and the key facts. */
  intro?: ReactNode;
  /** The full details, folded behind "อ่านรายละเอียดทั้งหมด". */
  children?: ReactNode;
  /** Preview only: nothing is saved. */
  demo?: boolean;
}) {
  const [decision, setDecision] = useState<ParentDecision | null>(initialDecision);
  const [editing, setEditing] = useState(!signerName);
  const [name, setName] = useState(signerName ?? "");
  const [relationship, setRelationship] = useState<string | null>(null);
  const [research, setResearch] = useState<boolean | null>(initialResearch);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const nameReady = !editing || name.trim().length >= 2;

  function decide(agree: boolean) {
    setError(null);
    if (editing && !nameReady) {
      setError("พิมพ์ชื่อ-นามสกุลผู้ปกครองก่อนนะคะ");
      return;
    }
    if (demo) {
      setDecision(agree ? "agreed" : "declined");
      if (!agree) setResearch(null);
      return;
    }
    startTransition(async () => {
      const result = await submitElementalParentDecision({
        agree,
        // Left empty, the server signs with the name from the sign-up.
        parentName: editing ? name : "",
        relationship,
        researchOptIn: agree ? research : null,
        formId,
      });
      if (result.ok) {
        setDecision(agree ? "agreed" : "declined");
        if (!agree) setResearch(null);
      } else setError(result.error);
    });
  }

  function changeResearch(value: boolean) {
    setError(null);
    if (demo) {
      setResearch(value);
      return;
    }
    startTransition(async () => {
      const result = await changeElementalParentResearch(value, formId);
      if (result.ok) setResearch(value);
      else setError(result.error);
    });
  }

  function withdraw() {
    setError(null);
    if (demo) {
      setDecision("withdrawn");
      setResearch(false);
      return;
    }
    startTransition(async () => {
      const result = await withdrawElementalParentDecision(formId);
      if (result.ok) {
        setDecision("withdrawn");
        setResearch(false);
      } else setError(result.error);
    });
  }

  const details = children && (
    <details className={foldClass} style={fold}>
      <summary className={summaryClass}>อ่านรายละเอียดทั้งหมด</summary>
      <div className="space-y-6 pt-3">{children}</div>
    </details>
  );

  if (decision) {
    const done: Record<ParentDecision, string> = {
      agreed: `บันทึกความยินยอมให้ ${nickname} เข้าร่วมงานแล้วค่ะ`,
      declined: `บันทึกคำตอบแล้วค่ะ ${nickname} จะยังส่งผลงานไม่ได้ ถ้าเปลี่ยนใจ กลับมาที่ลิงก์นี้ได้${linkUntil ? `จนถึง ${linkUntil} ` : ""}นะคะ`,
      withdrawn: `ถอนความยินยอมเรียบร้อยแล้วค่ะ ถ้ากดผิดหรือเปลี่ยนใจ ให้ความยินยอมอีกครั้งได้ที่ลิงก์นี้${linkUntil ? `จนถึง ${linkUntil} ` : ""}ค่ะ มีคำถามทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`,
    };
    return (
      <div className="space-y-5">
        <p className="flex items-center gap-3 text-[17px] font-semibold leading-relaxed" role="status">
          {decision === "agreed" && <CircleCheck className="h-6 w-6 shrink-0" style={{ color: EL.flame }} aria-hidden="true" />}
          {done[decision]}
        </p>
        {decision === "agreed" && (
          <ResearchChoice
            nickname={nickname}
            research={research}
            onChange={changeResearch}
            disabled={pending}
            after={
              <Muted>
                เปลี่ยนคำตอบได้ที่ลิงก์นี้{linkUntil ? `จนถึง ${linkUntil}` : ""} หลังจากนั้นทักไลน์ {SHIFT_PAYMENT.lineId}{" "}
                ไม่มีผลกับการแข่งค่ะ
              </Muted>
            }
          />
        )}
        {details}
        {decision === "agreed" && (
          <div>
            <Muted>
              ถอนความยินยอมให้เข้าร่วมงานได้ทุกเมื่อ ที่ลิงก์นี้{linkUntil ? `จนถึง ${linkUntil}` : ""} หรือทักไลน์{" "}
              {SHIFT_PAYMENT.lineId} เมื่อถอนแล้ว ทีมจะส่งหรือแก้ผลงานไม่ได้ และคำตอบเรื่องงานวิจัยจะเปลี่ยนเป็นไม่ยินยอมค่ะ
            </Muted>
            <button type="button" onClick={withdraw} disabled={pending} className={linkButton} style={{ color: EL.inkSoft }}>
              ถอนความยินยอมให้เข้าร่วมงาน
            </button>
          </div>
        )}
        {decision === "declined" && (
          <button type="button" onClick={() => setDecision(null)} className={linkButton} style={{ color: EL.inkSoft }}>
            เปลี่ยนเป็นยินยอม
          </button>
        )}
        {decision === "withdrawn" && (
          <button
            type="button"
            onClick={() => {
              // The research question is asked fresh, never pre-selected.
              setResearch(null);
              setDecision(null);
            }}
            className={linkButton}
            style={{ color: EL.inkSoft }}
          >
            ให้ความยินยอมอีกครั้ง
          </button>
        )}
        {error && <ErrorText>{error}</ErrorText>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {intro}
      <section className="space-y-4 rounded-2xl p-5 sm:p-6" style={{ boxShadow: `inset 0 0 0 2px ${EL.flame}` }} aria-label="ความยินยอม">
        <p className="text-[15px] leading-relaxed">{consentStatement(fullName, nickname)}</p>
        {editing ? (
          <div className="space-y-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ชื่อ-นามสกุลผู้ปกครอง"
              aria-label="ชื่อ-นามสกุลผู้ปกครอง"
              autoComplete="name"
              className={fieldClass}
              style={fieldStyle}
            />
            <div className="space-y-2">
              <p className="text-sm" style={{ color: EL.inkSoft }}>
                ความเกี่ยวข้องกับ {nickname} (ไม่บังคับ)
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={`ความเกี่ยวข้องกับ ${nickname}`}>
                {PARENT_RELATIONSHIPS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRelationship(relationship === r ? null : r)}
                    aria-pressed={relationship === r}
                    className="min-h-12 rounded-full px-5 text-[15px] font-semibold"
                    style={relationship === r ? { backgroundColor: EL.ink, color: EL.cream } : outline}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 text-[15px]">
            <span>
              ลงชื่อโดย <span className="font-semibold">{name}</span>
            </span>
            <button type="button" onClick={() => setEditing(true)} className={linkButton} style={{ color: EL.inkSoft }}>
              แก้ไข
            </button>
          </p>
        )}
        <button
          type="button"
          onClick={() => decide(true)}
          disabled={pending || !nameReady}
          aria-busy={pending}
          className={`${primaryClass} min-h-14 w-full text-lg`}
          style={filled}
        >
          {pending && <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />}
          {PARENT_AGREE_LABEL}
        </button>
      </section>
      <ResearchChoice
        nickname={nickname}
        research={research}
        onChange={setResearch}
        disabled={pending}
        after={research !== null && <Muted>ระบบจะบันทึกคำตอบนี้เมื่อกด &ldquo;{PARENT_AGREE_LABEL}&rdquo; ด้านบนค่ะ</Muted>}
      />
      {details}
      <button type="button" onClick={() => decide(false)} disabled={pending || !nameReady} className={linkButton} style={{ color: EL.inkSoft }}>
        ไม่ยินยอมให้เข้าร่วม
      </button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
