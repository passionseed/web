"use client";

import { useState, type FormEvent } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  NO_PROBLEM,
  type OwnerRoles,
} from "@/lib/hackathon/elemental/owner-confirm";

import { FIELD, FIELD_CLASS, RoleChecks, TermsAgree } from "./OwnerConfirm";
const RULE = "1px solid rgba(243,239,230,0.28)";

const ELEMENT_OPTIONS = [
  ...ELEMENTAL.elements.map((e) => ({
    value: e.key as string,
    label: `ธาตุ${e.th}`,
  })),
  { value: NO_PROBLEM, label: "ไม่มีโจทย์ (Mentor อย่างเดียว)" },
];

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[18px]" style={{ fontWeight: 400 }}>
        {label}
      </span>
      {hint && (
        <>
          {" "}
          <span
            className="text-[15px]"
            style={{ fontWeight: 300, color: EL.creamSoft }}
          >
            {hint}
          </span>
        </>
      )}
      {children}
    </label>
  );
}

/**
 * Registration for someone the team hasn't sent a link to: an organisation
 * with a problem, or a plain mentor. Same choices and terms as the owner
 * kit. Sending emails a link; opening it finishes the registration.
 */
export function OwnerRegister({ due }: { due: string }) {
  const [orgName, setOrgName] = useState("");
  const [element, setElement] = useState("");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [email, setEmail] = useState("");
  const [credit, setCredit] = useState("");
  const [creditTouched, setCreditTouched] = useState(false);
  const [roles, setRoles] = useState<OwnerRoles>({
    clip: true,
    judge: false,
    demoDay: false,
    mentor: false,
  });
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const mentorOnly = element === NO_PROBLEM;
  const shownCredit = creditTouched ? credit : orgName;

  async function send(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/hackathon/elemental/owner-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName,
          element,
          name,
          title,
          email,
          credit: shownCredit,
          roles: mentorOnly ? { mentor: true } : roles,
          agree,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(
          typeof data.error === "string" && data.error !== "forbidden"
            ? data.error
            : "ส่งไม่สำเร็จ ลองอีกครั้ง",
        );
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div
        className="mt-8 px-4 py-3"
        style={{ border: `1px solid ${EL.toxicCyan}` }}
        role="status"
      >
        <p
          className="text-[18px]"
          style={{ color: EL.toxicCyan, fontWeight: 400 }}
        >
          เราส่งลิงก์ยืนยันไปที่ {sentTo} แล้ว
        </p>
        <p
          className="mt-1 text-[16px] leading-[1.6]"
          style={{ fontWeight: 300, color: EL.creamSoft }}
        >
          กดลิงก์ในอีเมลเพื่อยืนยันและเข้าหน้าเจ้าของโจทย์ ลิงก์ใช้ได้ 24 ชั่วโมง ถ้าไม่เห็น
          ดูในโฟลเดอร์ Junk หรือ Spam
        </p>
        <button
          type="button"
          onClick={() => setSentTo(null)}
          className="mt-2 min-h-[44px] text-[16px] underline underline-offset-4"
          style={{ fontWeight: 300 }}
        >
          แก้ข้อมูลหรือใช้อีเมลอื่น
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="mt-8 max-w-[640px]">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ชื่อ-นามสกุล">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={120}
            autoComplete="name"
            className={FIELD_CLASS}
            style={FIELD}
          />
        </Field>
        <Field label="ตำแหน่ง" hint="ถ้ามี">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            autoComplete="organization-title"
            className={FIELD_CLASS}
            style={FIELD}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="ชื่อองค์กร">
            <input
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              required
              maxLength={120}
              autoComplete="organization"
              className={FIELD_CLASS}
              style={FIELD}
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="อีเมล" hint="ใช้เข้าหน้าเจ้าของโจทย์ของคุณ">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={200}
              autoComplete="email"
              inputMode="email"
              className={FIELD_CLASS}
              style={FIELD}
            />
          </Field>
        </div>
      </div>

      <div className="mt-8 pt-6" style={{ borderTop: RULE }}>
        <fieldset>
          <legend className="text-[18px]" style={{ fontWeight: 400 }}>
            โจทย์ของคุณอยู่ธาตุไหน
          </legend>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ELEMENT_OPTIONS.map((o) => {
              const on = element === o.value;
              return (
                <label
                  key={o.value}
                  className={`flex min-h-[48px] cursor-pointer items-center px-3 py-2 text-[17px] ${o.value === NO_PROBLEM ? "col-span-2 sm:col-span-1" : ""}`}
                  style={{
                    border: `1px solid ${on ? EL.cream : "rgba(243,239,230,0.35)"}`,
                    background: on ? EL.cream : "transparent",
                    color: on ? EL.ink : EL.cream,
                    fontWeight: on ? 400 : 300,
                  }}
                >
                  <input
                    type="radio"
                    name="element"
                    value={o.value}
                    checked={on}
                    onChange={() => setElement(o.value)}
                    className="sr-only"
                    required
                  />
                  {o.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="mt-8 pt-6" style={{ borderTop: RULE }}>
        <fieldset>
          <legend className="text-[18px]" style={{ fontWeight: 400 }}>
            อยากร่วมแบบไหน
          </legend>
          <p
            className="mb-3 mt-1 text-[15px]"
            style={{ fontWeight: 300, color: EL.creamSoft }}
          >
            {mentorOnly
              ? "ไม่มีโจทย์ก็เป็น Mentor ให้ทีมน้อง ๆ ได้"
              : "เลือกได้หลายอย่าง เปลี่ยนทีหลังได้ทุกเมื่อ"}
          </p>
          <RoleChecks
            roles={
              mentorOnly
                ? { clip: false, judge: false, demoDay: false, mentor: true }
                : roles
            }
            onChange={(p) => setRoles((r) => ({ ...r, ...p }))}
            due={due}
            mentorOnly={mentorOnly}
          />
        </fieldset>
      </div>

      <div className="mt-8 pt-6" style={{ borderTop: RULE }}>
        <Field label="ชื่อที่ให้แสดงเป็นเครดิต">
          <input
            value={shownCredit}
            onChange={(e) => {
              setCreditTouched(true);
              setCredit(e.target.value);
            }}
            maxLength={120}
            placeholder="ชื่อองค์กร หรือชื่อของคุณ"
            className={FIELD_CLASS}
            style={FIELD}
          />
        </Field>
      </div>

      <TermsAgree
        accent={EL.flameCore}
        credit={shownCredit}
        agree={agree}
        onAgree={setAgree}
      />

      {error && (
        <p
          className="mt-3 text-[17px]"
          style={{ color: EL.flame, fontWeight: 400 }}
          role="alert"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !agree}
        aria-busy={busy}
        className={`mt-4 min-h-[56px] w-full px-5 py-4 ${busy || !agree ? "opacity-40" : ""}`}
        style={{
          background: EL.cream,
          color: EL.ink,
          fontSize: 20,
          fontWeight: 400,
        }}
      >
        {busy ? "กำลังส่ง" : "ลงทะเบียนและส่งลิงก์ยืนยันทางอีเมล"}
      </button>
    </form>
  );
}
