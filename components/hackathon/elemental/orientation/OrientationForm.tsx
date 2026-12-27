"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState, type CSSProperties, type ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import {
  EXPERIENCE_MAX,
  EXPERIENCE_MIN,
  JOINED_LABEL,
  JOINED_VALUES,
  ONSITE_LABEL,
  ONSITE_VALUES,
  ORIENTATION_GRADE_LABEL,
  ORIENTATION_GRADES,
  TEAM_FORMED_LABEL,
  TEAM_FORMED_VALUES,
  THAI_PROVINCES,
  type OrientationPrefill,
} from "@/lib/hackathon/elemental/orientation-form";

/**
 * The orientation form, phone first: people open it from a link or QR code
 * during the Google Meet call. One column, big targets, numbered questions so
 * staff can say "ข้อ 3" on the call. DRAFT copy: every Thai string here.
 */

const field = "w-full rounded-xl px-4 py-3 text-base outline-none focus-visible:ring-2";
const fieldStyle: CSSProperties = { backgroundColor: "white", boxShadow: `inset 0 0 0 1px ${EL.ink}40` };
const bright = "inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold disabled:opacity-60";
const brightStyle: CSSProperties = { backgroundColor: EL.flame, color: EL.flameWhite };

const ERROR_COPY: Record<string, string> = {
  signed_out: "หลุดออกจากระบบ รีเฟรชหน้าแล้วเข้าใหม่",
  not_found: "ไม่พบการสมัครที่จ่ายแล้วของบัญชีนี้",
  rate_limited: "ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่",
  invalid: "ยังตอบไม่ครบ หรือมีข้อที่ดูไม่ถูก ลองเช็กอีกที",
};
const FALLBACK_ERROR = "ส่งไม่สำเร็จ ลองอีกครั้ง";

function Question({ n, label, hint, htmlFor, children }: { n: number; label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  const title = (
    <>
      <span className="mr-2 font-mono text-sm" style={{ color: EL.flame }}>
        {n}
      </span>
      <span className="font-semibold">{label}</span>
      {hint && (
        <span className="ml-2 text-sm font-normal" style={{ color: EL.inkSoft }}>
          {hint}
        </span>
      )}
    </>
  );
  // A group of choices gets a fieldset; a single box gets a label.
  if (htmlFor) {
    return (
      <div className="space-y-2">
        <label htmlFor={htmlFor} className="block">
          {title}
        </label>
        {children}
      </div>
    );
  }
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2">{title}</legend>
      {children}
    </fieldset>
  );
}

function Choices<T extends string>({
  name,
  values,
  labels,
  value,
  onChange,
  columns,
}: {
  name: string;
  values: readonly T[];
  labels: Record<T, string>;
  value: T | undefined;
  onChange: (v: T) => void;
  columns: string;
}) {
  return (
    <div className={`grid gap-2 ${columns}`}>
      {values.map((v) => {
        const on = value === v;
        return (
          <label
            key={v}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-3 py-2 text-center text-base transition-colors has-[:focus-visible]:ring-2"
            style={
              on
                ? { backgroundColor: `${EL.flame}1f`, boxShadow: `inset 0 0 0 2px ${EL.flame}`, fontWeight: 600 }
                : { backgroundColor: "white", boxShadow: `inset 0 0 0 1px ${EL.ink}40` }
            }
          >
            <input type="radio" name={name} value={v} checked={on} onChange={() => onChange(v)} className="sr-only" />
            {labels[v]}
          </label>
        );
      })}
    </div>
  );
}

type Draft = {
  teamName: string;
  fullName: string;
  experience: number;
  onsite?: (typeof ONSITE_VALUES)[number];
  province: string;
  grade?: (typeof ORIENTATION_GRADES)[number];
  faculty: string;
  workshopWish: string;
  teamFormed?: (typeof TEAM_FORMED_VALUES)[number];
  discordJoined?: (typeof JOINED_VALUES)[number];
  lineOpenchatJoined?: (typeof JOINED_VALUES)[number];
};

/** The numbers of the questions still empty, for one line under the button. */
function missing(d: Draft): number[] {
  const empty: [number, boolean][] = [
    [1, !d.teamName.trim()],
    [2, !d.fullName.trim()],
    [4, !d.onsite],
    [5, !d.province],
    [6, !d.grade],
    [7, !d.faculty.trim()],
    [9, !d.teamFormed],
    [10, !d.discordJoined],
    [11, !d.lineOpenchatJoined],
  ];
  return empty.filter(([, isEmpty]) => isEmpty).map(([n]) => n);
}

export function OrientationForm({ initial, saved: savedBefore, demo }: { initial: OrientationPrefill; saved: boolean; demo?: boolean }) {
  const id = useId();
  const [d, setD] = useState<Draft>({
    teamName: initial.teamName ?? "",
    fullName: initial.fullName ?? "",
    experience: initial.experience ?? EXPERIENCE_MIN,
    onsite: initial.onsite,
    province: initial.province ?? "",
    grade: initial.grade,
    faculty: initial.faculty ?? "",
    workshopWish: initial.workshopWish ?? "",
    teamFormed: initial.teamFormed,
    discordJoined: initial.discordJoined,
    lineOpenchatJoined: initial.lineOpenchatJoined,
  });
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const [everSaved, setEverSaved] = useState(savedBefore);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((prev) => ({ ...prev, [k]: v }));
    if (status === "saved") setStatus("idle");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const left = missing(d);
    if (left.length) {
      setError(`ยังไม่ได้ตอบข้อ ${left.join(", ")}`);
      return;
    }
    setError(null);
    if (demo) {
      setStatus("saved");
      setEverSaved(true);
      return;
    }
    setStatus("saving");
    try {
      const res = await fetch("/api/hackathon/elemental/orientation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...d, workshopWish: d.workshopWish.trim() || null }),
      });
      if (res.ok) {
        setStatus("saved");
        setEverSaved(true);
        return;
      }
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError((json.error && ERROR_COPY[json.error]) || FALLBACK_ERROR);
    } catch {
      setError(FALLBACK_ERROR);
    }
    setStatus("idle");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <Question n={1} label="ชื่อทีม" htmlFor={`${id}-team`}>
        <input id={`${id}-team`} value={d.teamName} onChange={(e) => set("teamName", e.target.value)} maxLength={80} autoComplete="off" className={field} style={fieldStyle} />
      </Question>

      <Question n={2} label="ชื่อจริง" htmlFor={`${id}-name`}>
        <input id={`${id}-name`} value={d.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={120} autoComplete="name" className={field} style={fieldStyle} />
      </Question>

      <Question n={3} label="เคยแข่งมามากแค่ไหน" htmlFor={`${id}-exp`}>
        <div className="space-y-1">
          <div className="flex items-center gap-4">
            <input
              id={`${id}-exp`}
              type="range"
              min={EXPERIENCE_MIN}
              max={EXPERIENCE_MAX}
              step={1}
              value={d.experience}
              onChange={(e) => set("experience", Number(e.target.value))}
              aria-valuetext={d.experience === EXPERIENCE_MAX ? `${EXPERIENCE_MAX} มือฉมัง` : String(d.experience)}
              className="h-10 flex-1 cursor-pointer"
              style={{ accentColor: EL.flame }}
            />
            <output htmlFor={`${id}-exp`} className="w-10 text-right font-mono text-2xl font-semibold tabular-nums" style={{ color: EL.flame }}>
              {d.experience}
            </output>
          </div>
          <div className="flex justify-between pr-14 text-sm" style={{ color: EL.inkSoft }}>
            <span>{EXPERIENCE_MIN}</span>
            <span>{EXPERIENCE_MAX} มือฉมัง</span>
          </div>
        </div>
      </Question>

      <Question n={4} label="ทีมสนใจมา onsite ไหม">
        <Choices name="onsite" values={ONSITE_VALUES} labels={ONSITE_LABEL} value={d.onsite} onChange={(v) => set("onsite", v)} columns="grid-cols-2" />
      </Question>

      <Question n={5} label="อยู่จังหวัดไหน" htmlFor={`${id}-province`}>
        <div className="relative">
          <select
            id={`${id}-province`}
            value={d.province}
            onChange={(e) => set("province", e.target.value)}
            className={`${field} appearance-none pr-11`}
            style={{ ...fieldStyle, color: d.province ? EL.ink : EL.inkSoft }}
          >
            <option value="" disabled>
              เลือกจังหวัด
            </option>
            {THAI_PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2" style={{ color: EL.inkSoft }} />
        </div>
      </Question>

      <Question n={6} label="อยู่ ม. อะไร">
        <Choices name="grade" values={ORIENTATION_GRADES} labels={ORIENTATION_GRADE_LABEL} value={d.grade} onChange={(v) => set("grade", v)} columns="grid-cols-3 sm:grid-cols-6" />
      </Question>

      <Question n={7} label="อยากเข้าคณะอะไร" htmlFor={`${id}-faculty`}>
        <input id={`${id}-faculty`} value={d.faculty} onChange={(e) => set("faculty", e.target.value)} maxLength={200} autoComplete="off" className={field} style={fieldStyle} />
      </Question>

      <Question n={8} label="อยากให้พี่จัด workshop หรือช่วยเรื่องไหนเป็นพิเศษไหม" hint="ไม่ตอบก็ได้" htmlFor={`${id}-wish`}>
        <textarea id={`${id}-wish`} value={d.workshopWish} onChange={(e) => set("workshopWish", e.target.value)} maxLength={1000} rows={3} className={field} style={fieldStyle} />
      </Question>

      <Question n={9} label="ทีมเราจับกันเอง หรือมาจับในงาน">
        <Choices name="team-formed" values={TEAM_FORMED_VALUES} labels={TEAM_FORMED_LABEL} value={d.teamFormed} onChange={(v) => set("teamFormed", v)} columns="grid-cols-1" />
      </Question>

      <Question n={10} label="เข้า Discord ยัง">
        <Choices name="discord-joined" values={JOINED_VALUES} labels={JOINED_LABEL} value={d.discordJoined} onChange={(v) => set("discordJoined", v)} columns="grid-cols-2" />
      </Question>

      <Question n={11} label="เข้า LINE OpenChat ยัง">
        <Choices name="line-openchat-joined" values={JOINED_VALUES} labels={JOINED_LABEL} value={d.lineOpenchatJoined} onChange={(v) => set("lineOpenchatJoined", v)} columns="grid-cols-2" />
      </Question>

      <div className="space-y-3">
        <button type="submit" disabled={status === "saving"} aria-busy={status === "saving"} className={bright} style={brightStyle}>
          {status === "saving" ? "กำลังส่ง…" : everSaved ? "บันทึกคำตอบที่แก้" : "ส่งคำตอบ"}
        </button>
        <div aria-live="polite" className="text-center text-sm">
          {error && (
            <p role="alert" style={{ color: EL.ember }}>
              {error}
            </p>
          )}
          {status === "saved" && (
            <p style={{ color: EL.ink }}>
              ได้แล้ว ขอบคุณ! กลับมาแก้ได้ตลอดที่ลิงก์เดิม ·{" "}
              <Link href={demo ? "/hackathon/elemental/home/demo" : "/hackathon/elemental/home"} className="underline underline-offset-4">
                กลับหน้าหลัก
              </Link>
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
