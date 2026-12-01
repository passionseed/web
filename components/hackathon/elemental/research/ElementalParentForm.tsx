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
import { PARENT_RELATIONSHIPS } from "@/lib/hackathon/elemental/research";

import { ErrorText, Muted, YesNo, fieldClass, fieldStyle, filled, outline, primaryClass } from "./ui";

export type ParentDecision = "agreed" | "declined" | "withdrawn";

const linkButton = "min-h-12 text-sm font-semibold underline underline-offset-4";

/**
 * The parent's typed full name, relationship and tick are their electronic
 * signature (Electronic Transactions Act s.9). The research choice is asked
 * separately, and either answer is fine.
 */
export function ElementalParentForm({
  decision: initialDecision,
  research: initialResearch,
  nickname,
  fullName,
  linkUntil,
  formId,
  children,
  demo,
}: {
  decision: ParentDecision | null;
  research: boolean | null;
  nickname: string;
  fullName: string;
  /** When this link stops working, for copy: "15 ธ.ค." */
  linkUntil: string | null;
  /** Which link this page was opened from; the actions refuse another child's (parent-session.ts). */
  formId: string;
  children?: ReactNode;
  /** Preview only: nothing is saved. */
  demo?: boolean;
}) {
  const [decision, setDecision] = useState<ParentDecision | null>(initialDecision);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [research, setResearch] = useState<boolean | null>(initialResearch);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(agree: boolean) {
    setError(null);
    if (demo) {
      setDecision(agree ? "agreed" : "declined");
      return;
    }
    startTransition(async () => {
      const result = await submitElementalParentDecision({
        agree,
        parentName: name,
        relationship,
        confirmed,
        researchOptIn: research,
        formId,
      });
      if (result.ok) setDecision(agree ? "agreed" : "declined");
      else setError(result.error);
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

  if (decision) {
    const done: Record<ParentDecision, string> = {
      agreed: `บันทึกความยินยอมให้ ${nickname} เข้าร่วมงานแล้วค่ะ`,
      declined: `บันทึกคำตอบแล้วค่ะ ${nickname} จะยังส่งผลงานไม่ได้ ถ้าเปลี่ยนใจ กลับมาที่ลิงก์นี้ได้${linkUntil ? `จนถึง ${linkUntil} ` : ""}นะคะ`,
      withdrawn: `ถอนความยินยอมเรียบร้อยแล้วค่ะ มีคำถามทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`,
    };
    return (
      <div className="space-y-6">
        <p className="flex items-center gap-3 text-[17px] font-semibold leading-relaxed" role="status">
          {decision === "agreed" && <CircleCheck className="h-6 w-6 shrink-0" style={{ color: EL.flame }} aria-hidden="true" />}
          {done[decision]}
        </p>
        {decision === "agreed" && (
          <section className="space-y-3">
            <p className="font-semibold">งานวิจัย: {research ? "ยินยอม" : "ไม่ยินยอม"}</p>
            <Muted>
              เปลี่ยนคำตอบได้ที่ลิงก์นี้{linkUntil ? `จนถึง ${linkUntil}` : ""} หลังจากนั้นทักไลน์ {SHIFT_PAYMENT.lineId}
              ไม่มีผลกับการแข่งค่ะ
            </Muted>
            <button
              type="button"
              onClick={() => changeResearch(!research)}
              disabled={pending}
              className={primaryClass}
              style={outline}
            >
              {research ? "เปลี่ยนเป็น ไม่ยินยอมให้ใช้ในงานวิจัย" : "เปลี่ยนเป็น ยินยอมให้ใช้ในงานวิจัย"}
            </button>
          </section>
        )}
        {children && (
          <details className="text-sm leading-relaxed">
            <summary className="min-h-12 cursor-pointer py-3 font-semibold">อ่านรายละเอียดอีกครั้ง</summary>
            <div className="space-y-6 pt-3">{children}</div>
          </details>
        )}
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
        {error && <ErrorText>{error}</ErrorText>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {children}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">งานวิจัย (เลือกได้ ไม่มีผลกับการแข่ง)</h2>
        <p className="text-[15px] leading-relaxed">
          ยินยอมให้ใช้คำตอบแบบสอบถามและผลงานของ {nickname} ในงานวิจัยตามรายละเอียดด้านบนไหมคะ
          จะใช้ก็ต่อเมื่อ {nickname} ยินยอมด้วยค่ะ
        </p>
        <YesNo
          value={research}
          onChange={setResearch}
          yes="ยินยอม"
          no="ไม่ยินยอม"
          label="ยินยอมให้ใช้ในงานวิจัยไหม"
        />
      </section>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="ชื่อ-นามสกุลผู้ปกครอง"
        aria-label="ชื่อ-นามสกุลผู้ปกครอง"
        autoComplete="name"
        className={fieldClass}
        style={fieldStyle}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label={`ความเกี่ยวข้องกับ ${nickname}`}>
        {PARENT_RELATIONSHIPS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRelationship(r)}
            aria-pressed={relationship === r}
            className="min-h-12 rounded-full px-5 text-[15px] font-semibold"
            style={relationship === r ? { backgroundColor: EL.ink, color: EL.cream } : outline}
          >
            {r}
          </button>
        ))}
      </div>
      <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl p-4 text-[15px] leading-relaxed" style={outline}>
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0"
          style={{ accentColor: EL.flame }}
        />
        ข้าพเจ้าเป็นผู้ปกครองของ {fullName} อ่านรายละเอียดด้านบนแล้ว ยินยอมให้เข้าร่วมงานแข่ง และให้ PassionSeed
        ใช้ข้อมูลเพื่อจัดงานตามที่แจ้ง ส่วนงานวิจัยเป็นไปตามที่เลือกไว้ด้านบน
        การพิมพ์ชื่อและกดยินยอมนี้ถือเป็นการลงลายมือชื่ออิเล็กทรอนิกส์
      </label>
      <button
        type="button"
        onClick={() => decide(true)}
        disabled={pending || !confirmed || research === null}
        aria-busy={pending}
        className={`${primaryClass} w-full`}
        style={filled}
      >
        {pending && <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />}
        ยินยอมให้เข้าร่วมงาน
      </button>
      {research === null && <Muted>เลือกคำตอบเรื่องงานวิจัยด้านบนก่อนนะคะ เลือกไม่ยินยอมก็ยังให้เข้าร่วมงานได้ค่ะ</Muted>}
      <button type="button" onClick={() => decide(false)} disabled={pending} className={`${primaryClass} w-full`} style={outline}>
        ไม่ยินยอมให้เข้าร่วมงาน
      </button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
