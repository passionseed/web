import Link from "next/link";
import type { ReactNode } from "react";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { SeedstackNoticeRow } from "@/lib/seedstack/consent";

/** Shared look for the parent, questionnaire and hand-in pages: the pay page's cream ground. */

export const primaryClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold disabled:opacity-50";
export const filled = { backgroundColor: EL.flame, color: EL.flameWhite } as const;
export const outline = { boxShadow: `inset 0 0 0 1px ${EL.ink}` } as const;
export const fieldClass = "w-full rounded-xl bg-white/70 px-4 py-3 text-base outline-none focus:ring-2";
export const fieldStyle = { boxShadow: `inset 0 0 0 1px ${EL.ink}33`, color: EL.ink } as const;

export function Page({ eyebrow, title, children }: { eyebrow?: string; title: string; children: ReactNode }) {
  return (
    <div className={trirong.variable}>
      <main
        className="min-h-[100dvh] px-4 py-10 sm:px-8 sm:py-16"
        style={{ backgroundColor: EL.cream, color: EL.ink, fontFamily: EL_FONT.body }}
      >
        <div className="mx-auto max-w-xl space-y-6">
          {eyebrow && (
            <p className="text-xs uppercase tracking-[0.2em]" style={{ fontFamily: EL_FONT.mono, color: EL.inkSoft }}>
              {eyebrow}
            </p>
          )}
          <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
            {title}
          </h1>
          {children}
        </div>
      </main>
    </div>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm leading-relaxed" style={{ color: EL.inkSoft }}>
      {children}
    </p>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm font-semibold" style={{ color: EL.ember }} role="alert">
      {children}
    </p>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-block min-h-12 py-3 text-sm font-semibold underline underline-offset-4">
      {children}
    </Link>
  );
}

/** A PDPA notice: every row in full, for the parent deciding; or folded, for the student. */
export function Notice({
  title,
  rows,
  folded,
}: {
  title: string;
  rows: readonly SeedstackNoticeRow[];
  folded?: boolean;
}) {
  const list = (
    <ul className="divide-y" style={{ borderColor: `${EL.ink}1a` }}>
      {rows.map((row) => (
        <li key={row.lead} className="flex gap-3 py-3">
          <span className="w-7 shrink-0 text-lg leading-7" aria-hidden="true">
            {row.emoji}
          </span>
          <div className="min-w-0 space-y-1 text-[15px] leading-relaxed">
            <p className="font-semibold">{row.lead}</p>
            {row.text && <p>{row.text}</p>}
            {row.items && (
              <ul className="list-disc space-y-1 pl-5">
                {row.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
  if (folded) {
    return (
      <details className="rounded-2xl p-4" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}26` }}>
        <summary className="min-h-8 cursor-pointer font-semibold">{title}</summary>
        <div className="pt-2">{list}</div>
      </details>
    );
  }
  return (
    <section className="space-y-2 rounded-2xl p-4 sm:p-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}26` }}>
      <h2 className="text-xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {title}
      </h2>
      {list}
    </section>
  );
}

/** Two large yes or no buttons. */
export function YesNo({
  value,
  onChange,
  yes,
  no,
  label,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  yes: string;
  no: string;
  label: string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={label}>
      {[
        { v: true, text: yes },
        { v: false, text: no },
      ].map(({ v, text }) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className="min-h-12 rounded-2xl px-4 py-3 text-left text-[15px] font-semibold"
          style={value === v ? { backgroundColor: EL.ink, color: EL.cream } : outline}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
