"use client";

import { useState, type ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import {
  CONFIRM_TERMS,
  MENTOR_DAYS,
  ownerRolesSummary,
  type OwnerConfirmRecord,
  type OwnerRoles,
} from "@/lib/hackathon/elemental/owner-confirm";

const RULE = "1px solid rgba(243,239,230,0.28)";
const FIELD = { background: "rgba(30,28,26,0.6)", border: "1px solid rgba(243,239,230,0.45)", color: EL.cream, fontWeight: 300, outlineColor: EL.cream } as const;
const FIELD_CLASS = "mt-2 block w-full px-3 py-2.5 text-[17px] leading-[1.5] placeholder:text-[rgba(243,239,230,0.45)] focus:outline focus:outline-2";

const savedAtText = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Check({ checked, onChange, children, sub }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; sub?: ReactNode }) {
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

/**
 * The owner picks what they take on (clip, judging, mentor days), types their
 * name as a signature on the terms, and saves. Coming back to the same link
 * shows the last save, ready to change.
 */
export function OwnerConfirm({
  org,
  element,
  signature,
  due,
  saved,
  accent,
}: {
  org: string;
  element: string | null;
  signature: string;
  due: string;
  saved: OwnerConfirmRecord | null;
  accent: string;
}) {
  const [record, setRecord] = useState(saved);
  const [roles, setRoles] = useState<OwnerRoles>(
    saved?.roles ?? { clip: true, judge: false, demoDay: false, mentorDays: [], mentorTime: "" }
  );
  const [name, setName] = useState(saved?.name ?? "");
  const [title, setTitle] = useState(saved?.title ?? "");
  const [credit, setCredit] = useState(saved?.credit ?? "");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<OwnerRoles>) => setRoles((r) => ({ ...r, ...patch }));
  const mentor = roles.mentorDays.length > 0;
  const [mentorOpen, setMentorOpen] = useState(mentor);

  const toggleDay = (date: string, on: boolean) =>
    set({ mentorDays: on ? [...roles.mentorDays, date].sort() : roles.mentorDays.filter((d) => d !== date) });

  async function save() {
    setError(null);
    if (mentorOpen && !mentor) {
      setError("เลือกวันที่สะดวกเป็นพี่เลี้ยงอย่างน้อย 1 วัน หรือเอาติ๊กพี่เลี้ยงออก");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/hackathon/elemental/owner-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ o: org, el: element, s: signature, name, title, credit, roles, agree }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      setRecord(data.record);
      setAgree(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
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
          <p className="mt-1 text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>เปลี่ยนได้ทุกเมื่อ แก้ข้างล่างแล้วกดบันทึกใหม่</p>
        </div>
      )}

      <div className="space-y-3">
        <Check checked={roles.clip} onChange={(v) => set({ clip: v })} sub={`ราว 1 นาที ส่งภายใน ${due} ตามข้อ 02`}>
          คลิปเล่าโจทย์
        </Check>
        <div>
          <Check
            checked={roles.judge}
            onChange={(v) => set({ judge: v, demoDay: v ? roles.demoDay : false })}
            sub="ดูคลิปผลงานที่คัดมาเฉพาะโจทย์ของคุณ ทางออนไลน์"
          >
            ร่วมตัดสินโจทย์ของคุณ
          </Check>
          {roles.judge && (
            <div className="ml-9">
              <Check checked={roles.demoDay} onChange={(v) => set({ demoDay: v })} sub="ส. 12 ธ.ค. ตึก CSII จุฬาฯ">
                มาดูผลงานจริงที่ Demo Day ด้วย
              </Check>
            </div>
          )}
        </div>
        <div>
          <Check
            checked={mentorOpen}
            onChange={(v) => {
              setMentorOpen(v);
              if (!v) set({ mentorDays: [], mentorTime: "" });
            }}
            sub="เปิดเวลาเท่าที่สะดวก ไม่ต้องทุกวัน ทีมน้อง ๆ จองมาคุยกับคุณในห้องกลุ่มออนไลน์"
          >
            เปิดเวลาเป็นพี่เลี้ยง
          </Check>
          {mentorOpen && (
            <div className="ml-9 mt-2">
              <div className="flex flex-wrap gap-2">
                {MENTOR_DAYS.map((d) => {
                  const on = roles.mentorDays.includes(d.date);
                  return (
                    <button
                      key={d.date}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleDay(d.date, !on)}
                      className="min-h-[44px] px-4 text-[17px]"
                      style={{ border: `1px solid ${on ? accent : "rgba(243,239,230,0.45)"}`, background: on ? accent : "transparent", color: on ? EL.char : EL.cream, fontWeight: 400 }}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 block">
                <span className="text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ช่วงเวลาที่สะดวก</span>
                <input
                  value={roles.mentorTime}
                  onChange={(e) => set({ mentorTime: e.target.value })}
                  maxLength={200}
                  placeholder="เช่น 19:00 ถึง 20:00"
                  className={FIELD_CLASS}
                  style={FIELD}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-4 pt-6 sm:grid-cols-2" style={{ borderTop: RULE }}>
        <label className="block">
          <span className="text-[18px]" style={{ fontWeight: 400 }}>ชื่อ-นามสกุล</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" className={FIELD_CLASS} style={FIELD} />
        </label>
        <label className="block">
          <span className="text-[18px]" style={{ fontWeight: 400 }}>ตำแหน่ง</span>{" "}
          <span className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ถ้ามี</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoComplete="organization-title" className={FIELD_CLASS} style={FIELD} />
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
          <Check checked={agree} onChange={setAgree}>
            ฉันยืนยันตามนี้ ในนามของ{credit.trim() ? ` ${credit.trim()}` : "ตัวเองหรือองค์กร"}
          </Check>
        </div>
      </div>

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
