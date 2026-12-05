"use client";

import { useState, type ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import {
  CONFIRM_TERMS,
  ownerRolesSummary,
  type OwnerConfirmRecord,
  type OwnerRoles,
} from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerPrefill } from "@/lib/hackathon/elemental/owner-prefill";
import { OWNER_QA_ROLE_DETAIL, OWNER_QA_ROLE_LABEL } from "@/lib/hackathon/elemental/owner-qa";

const RULE = "1px solid rgba(243,239,230,0.28)";
export const FIELD = { background: "rgba(30,28,26,0.6)", border: "1px solid rgba(243,239,230,0.45)", color: EL.cream, fontWeight: 300, outlineColor: EL.cream } as const;
export const FIELD_CLASS = "mt-2 block w-full px-3 py-2.5 text-[17px] leading-[1.5] placeholder:text-[rgba(243,239,230,0.45)] focus:outline focus:outline-2";

const savedAtText = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function Check({ checked, onChange, children, sub }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; sub?: ReactNode }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1" style={{ fontSize: 19, fontWeight: 400, lineHeight: 1.45 }}>
      <input type="checkbox" className="mt-0.5 h-6 w-6 flex-none accent-[#f3efe6]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {children}
        {sub && <span className="mt-0.5 block text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>{sub}</span>}
      </span>
    </label>
  );
}

/** Where owners log in with the email they give here. */
export const OWNER_DASHBOARD_PATH = "/hackathon/elemental/owner";

/** The three things an owner can take on. A plain mentor (no problem of their own) only sees mentor. */
export function RoleChecks({
  roles,
  onChange,
  due,
  mentorOnly = false,
}: {
  roles: OwnerRoles;
  onChange: (patch: Partial<OwnerRoles>) => void;
  due: string;
  mentorOnly?: boolean;
}) {
  return (
    <div className="space-y-3">
      {!mentorOnly && (
        <>
          <Check checked={roles.clip} onChange={(v) => onChange({ clip: v })} sub={`ราว 1 นาที ส่งภายใน ${due}`}>
            คลิปเล่าโจทย์
          </Check>
          <div>
            <Check
              checked={roles.judge}
              onChange={(v) => onChange({ judge: v, demoDay: v ? roles.demoDay : false })}
              sub="ดูคลิปผลงานที่คัดมาเฉพาะโจทย์ของคุณ ทางออนไลน์"
            >
              ร่วมตัดสินโจทย์ของคุณ
            </Check>
            {roles.judge && (
              <div className="ml-9">
                <Check checked={roles.demoDay} onChange={(v) => onChange({ demoDay: v })} sub="ส. 12 ธ.ค. ตึก CSII จุฬาฯ">
                  มาดูผลงานจริงที่ Demo Day ด้วย
                </Check>
              </div>
            )}
          </div>
        </>
      )}
      <Check
        checked={roles.mentor}
        onChange={(v) => onChange({ mentor: v })}
        sub={OWNER_QA_ROLE_DETAIL}
      >
        {OWNER_QA_ROLE_LABEL}
      </Check>
    </div>
  );
}

/** The terms, word for word, and the tick that signs them with the typed name. */
export function TermsAgree({ accent, credit, agree, onAgree }: { accent: string; credit: string; agree: boolean; onAgree: (v: boolean) => void }) {
  return (
    <div className="mt-8 pt-4" style={{ borderTop: RULE }}>
      <p className="text-[18px]" style={{ fontWeight: 400 }}>ข้อตกลง</p>
      <ul className="mt-2 space-y-1.5">
        {CONFIRM_TERMS.map((t) => (
          <li key={t} className="flex gap-3 text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            <span className="mt-[0.6em] h-1.5 w-1.5 flex-none" style={{ background: accent }} aria-hidden="true" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Check checked={agree} onChange={onAgree}>
          ฉันยืนยันตามนี้ ในนามของ{credit.trim() ? ` ${credit.trim()}` : "ตัวเองหรือองค์กร"}
        </Check>
      </div>
    </div>
  );
}

/**
 * The owner picks what they take on (clip, judging, mentor), types their name
 * as a signature on the terms, gives the email they'll log in with, and saves.
 * Used on the owner kit (signed link) and on the owner page; both show the
 * last save, ready to change. With nothing saved, the owner kit can start it
 * from what staff already know (prefill), never the email.
 */
export function OwnerConfirm({
  org,
  element,
  signature,
  due,
  saved,
  accent,
  mentorOnly = false,
  prefill = null,
  onSaved,
}: {
  org: string;
  element: string | null;
  signature: string;
  due: string;
  saved: OwnerConfirmRecord | null;
  accent: string;
  /** A plain mentor with no problem of their own: only the mentor choice shows. */
  mentorOnly?: boolean;
  /** What staff already know (owner-prefill.ts). Only used when nothing is saved: a saved record always wins. */
  prefill?: OwnerPrefill | null;
  /** Told each saved record, so a status line above can tick itself. */
  onSaved?: (record: OwnerConfirmRecord) => void;
}) {
  const [record, setRecord] = useState(saved);
  const start = saved ?? prefill;
  const [roles, setRoles] = useState<OwnerRoles>(
    start?.roles ?? { clip: true, judge: false, demoDay: false, mentor: false }
  );
  const [name, setName] = useState(start?.name ?? "");
  const [title, setTitle] = useState(start?.title ?? "");
  const [credit, setCredit] = useState(start?.credit ?? "");
  // A new email waiting for its link shows in the field, so saving again keeps it waiting.
  const [email, setEmail] = useState(saved?.pendingEmail ?? saved?.email ?? "");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<OwnerRoles>) => setRoles((r) => ({ ...r, ...patch }));

  async function save() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/hackathon/elemental/owner-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ o: org, el: element, s: signature, name, title, credit, email, roles, agree }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      setRecord(data.record);
      onSaved?.(data.record);
      setAgree(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {prefill && !record && (
        <p className="mb-6 text-[17px] leading-[1.55]" style={{ fontWeight: 400, color: EL.cream }}>
          เรากรอกข้อมูลที่รู้ไว้ให้แล้ว แก้ได้ทุกช่อง
        </p>
      )}
      {record && (
        <div className="mb-8 px-4 py-3" style={{ border: `1px solid ${EL.toxicCyan}` }} role="status">
          <p className="text-[18px]" style={{ color: EL.toxicCyan, fontWeight: 400 }}>
            ยืนยันแล้ว {savedAtText(record.savedAt)} โดย {record.name}
          </p>
          <ul className="mt-1 text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            {ownerRolesSummary(record.roles).map((line) => (
              <li key={line}>· {line}</li>
            ))}
          </ul>
          <p className="mt-1 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>เปลี่ยนได้ทุกเมื่อ แก้ข้างล่างแล้วกดบันทึกใหม่</p>
          {record.email && (
            <p className="mt-1 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              {record.pendingEmail ? "ระหว่างนี้ยังเข้าได้ที่" : "ครั้งหน้าเข้าได้ที่"}{" "}
              <a href={OWNER_DASHBOARD_PATH} style={{ color: EL.cream, textDecoration: "underline", textUnderlineOffset: 4 }}>
                passionseed.org{OWNER_DASHBOARD_PATH}
              </a>{" "}
              ด้วยอีเมล {record.email}
            </p>
          )}
          {record.pendingEmail && (
            <p className="mt-2 text-[16px]" style={{ fontWeight: 400, color: EL.cream }}>
              ถ้าใช้อีเมล {record.pendingEmail} ได้ เราส่งลิงก์ยืนยันไปให้แล้ว กดลิงก์ในอีเมลภายใน 24 ชั่วโมง
              อีเมลนี้จึงจะใช้เข้าหน้าเจ้าของโจทย์ได้ ถ้าไม่ได้รับ ทักทีมงาน
            </p>
          )}
        </div>
      )}

      <RoleChecks roles={roles} onChange={set} due={due} mentorOnly={mentorOnly} />
      <p className="mt-4 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        เปลี่ยนทีหลังได้ทุกเมื่อ แก้แล้วกดบันทึกใหม่
      </p>

      <div className="mt-8 grid gap-4 pt-6 sm:grid-cols-2" style={{ borderTop: RULE }}>
        <label className="block">
          <span className="text-[18px]" style={{ fontWeight: 400 }}>ชื่อ-นามสกุล</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" className={FIELD_CLASS} style={FIELD} />
        </label>
        <label className="block">
          <span className="text-[18px]" style={{ fontWeight: 400 }}>ตำแหน่ง</span>{" "}
          <span className="text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ถ้ามี</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoComplete="organization-title" className={FIELD_CLASS} style={FIELD} />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-[18px]" style={{ fontWeight: 400 }}>อีเมล</span>{" "}
          <span className="text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ใช้เข้าหน้าเจ้าของโจทย์ของคุณ</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={200}
            autoComplete="email"
            inputMode="email"
            className={FIELD_CLASS}
            style={FIELD}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-[18px]" style={{ fontWeight: 400 }}>ชื่อที่ให้แสดงเป็นเครดิต</span>
          <input
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            maxLength={120}
            placeholder="ชื่อองค์กร หรือชื่อของคุณ"
            className={FIELD_CLASS}
            style={FIELD}
          />
        </label>
      </div>

      <TermsAgree accent={accent} credit={credit} agree={agree} onAgree={setAgree} />

      {error && (
        <p className="mt-3 text-[17px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={busy || !agree}
        aria-busy={busy}
        className={`mt-4 min-h-[56px] w-full px-5 py-4 ${busy || !agree ? "opacity-40" : ""}`}
        style={{ background: EL.cream, color: EL.ink, fontSize: 20, fontWeight: 400 }}
      >
        {busy ? "กำลังบันทึก" : record ? "บันทึกใหม่" : "ยืนยันและบันทึก"}
      </button>
    </div>
  );
}
