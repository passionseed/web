"use client";

import { useEffect, useState } from "react";

import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import {
  PACES,
  QUESTIONS,
  TEAM_MAX,
  TEXT_MAX,
  type Pace,
  type WorkshopKey,
} from "@/lib/hackathon/elemental/workshop-feedback";

const G = EL_GROUND;

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // Older browsers: a v4-shaped id from Math.random is enough to tell two answers apart.
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

/** One id per browser per workshop, so sending again updates the same answer. */
function responseIdFor(workshop: WorkshopKey): string {
  const key = `elemental-workshop-feedback:${workshop}`;
  try {
    const saved = window.localStorage.getItem(key);
    if (saved) return saved;
    const id = newId();
    window.localStorage.setItem(key, id);
    return id;
  } catch {
    return newId();
  }
}

function Question({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-3 text-[18px] leading-[1.5]" style={{ color: G.text }}>
        {label}
        {required && <span style={{ color: G.fine }}> *</span>}
      </legend>
      {children}
    </fieldset>
  );
}

function Choice({ selected, onClick, children, label }: { selected: boolean; onClick: () => void; children: React.ReactNode; label?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onClick}
      className="h-12 min-w-12 flex-1 rounded-md px-3 text-[17px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        background: selected ? G.action : G.inputFill,
        color: selected ? G.actionInk : G.text,
        border: `1px solid ${selected ? G.action : G.inputBorder}`,
        outlineColor: G.focus,
      }}
    >
      {children}
    </button>
  );
}

function Scale({ value, onChange, name }: { value: number | null; onChange: (v: number) => void; name: string }) {
  return (
    <div>
      <div role="radiogroup" aria-label={name} className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <Choice key={n} selected={value === n} onClick={() => onChange(n)} label={`${n} จาก 5`}>
            {n}
          </Choice>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[14px]" style={{ color: G.fine }}>
        <span>น้อย</span>
        <span>มาก</span>
      </div>
    </div>
  );
}

const inputStyle = {
  background: G.inputFill,
  color: G.text,
  border: `1px solid ${G.inputBorder}`,
  outlineColor: G.focus,
} as const;

export function WorkshopFeedbackForm({ workshop }: { workshop: WorkshopKey }) {
  const [responseId, setResponseId] = useState<string | null>(null);
  const [overall, setOverall] = useState<number | null>(null);
  const [usefulness, setUsefulness] = useState<number | null>(null);
  const [pace, setPace] = useState<Pace | null>(null);
  const [best, setBest] = useState("");
  const [improve, setImprove] = useState("");
  const [teamName, setTeamName] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setResponseId(responseIdFor(workshop)), [workshop]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!overall || !usefulness) return setError("ให้คะแนนสองข้อแรกก่อนส่ง");
    if (!pace) return setError("เลือกความเร็วก่อนส่ง");
    setError(null);
    setState("sending");
    try {
      const res = await fetch("/api/hackathon/elemental/workshop-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workshop, responseId: responseId ?? newId(), overall, usefulness, pace, best, improve, teamName }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "ส่งไม่สำเร็จ ลองอีกครั้ง");
        setState("idle");
        return;
      }
      setState("sent");
    } catch {
      setError("ส่งไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="rounded-lg p-6" style={{ background: G.cell }} role="status">
        <p className="text-[24px] leading-[1.4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          ขอบคุณ ได้รับแล้ว
        </p>
        <p className="mt-2 text-[17px] leading-[1.6]" style={{ color: G.secondary }}>
          ทีมงานอ่านทุกคำตอบ แล้วใช้ปรับเวิร์กช็อปถัดไป ถ้าอยากแก้คำตอบ กดส่งใหม่ได้เลย
        </p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="mt-4 text-[16px] underline underline-offset-4"
          style={{ color: G.text }}
        >
          แก้คำตอบ
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      <Question label={QUESTIONS.overall} required>
        <Scale value={overall} onChange={setOverall} name={QUESTIONS.overall} />
      </Question>

      <Question label={QUESTIONS.usefulness} required>
        <Scale value={usefulness} onChange={setUsefulness} name={QUESTIONS.usefulness} />
      </Question>

      <Question label={QUESTIONS.pace} required>
        <div role="radiogroup" aria-label={QUESTIONS.pace} className="flex gap-2">
          {PACES.map((p) => (
            <Choice key={p.value} selected={pace === p.value} onClick={() => setPace(p.value)}>
              {p.th}
            </Choice>
          ))}
        </div>
      </Question>

      <label className="block">
        <span className="mb-3 block text-[18px] leading-[1.5]">{QUESTIONS.best}</span>
        <textarea
          value={best}
          onChange={(e) => setBest(e.target.value)}
          maxLength={TEXT_MAX}
          rows={3}
          className="w-full rounded-md p-3 text-[17px] leading-[1.6] focus-visible:outline-2"
          style={inputStyle}
        />
      </label>

      <label className="block">
        <span className="mb-3 block text-[18px] leading-[1.5]">{QUESTIONS.improve}</span>
        <textarea
          value={improve}
          onChange={(e) => setImprove(e.target.value)}
          maxLength={TEXT_MAX}
          rows={3}
          className="w-full rounded-md p-3 text-[17px] leading-[1.6] focus-visible:outline-2"
          style={inputStyle}
        />
      </label>

      <label className="block">
        <span className="mb-3 block text-[18px] leading-[1.5]">{QUESTIONS.teamName}</span>
        <input
          value={teamName}
          onChange={(e) => setTeamName(e.target.value)}
          maxLength={TEAM_MAX}
          className="h-12 w-full rounded-md px-3 text-[17px] focus-visible:outline-2"
          style={inputStyle}
        />
      </label>

      {error && (
        <p role="alert" className="text-[16px]" style={{ color: G.error }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={state === "sending"}
        className="h-14 w-full rounded-md text-[18px] font-medium transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ background: G.action, color: G.actionInk, outlineColor: G.focus }}
      >
        {state === "sending" ? "กำลังส่ง..." : "ส่ง"}
      </button>
    </form>
  );
}
