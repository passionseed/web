"use client";

import type { ReactNode } from "react";

import { T, tint } from "@/components/shift/theme/tokens";

/**
 * Building blocks for the public SHIFT forms (apply, feedback): numbered
 * questions and thumb-sized choice chips. Colours come from the page through
 * the --shift-* variables; without them they are the riso inks.
 */

export const INPUT =
  "w-full border-0 border-b bg-transparent px-0 py-3 text-base outline-none transition-colors placeholder:text-[color:var(--shift-placeholder,rgba(242,234,217,0.3))] focus:border-[color:var(--shift-accent1,#ff6c2f)] focus:ring-0";

export function Question({
  num,
  label,
  hint,
  error,
  children,
}: {
  /** Omitted for warm-up questions that sit outside the numbered set. */
  num?: number;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="border-t py-7" style={{ borderColor: tint("1f") }}>
      <legend className="sr-only">{label}</legend>
      <div className="flex items-baseline gap-4">
        {num !== undefined && (
          <span
            className="font-kodchasan text-2xl font-bold"
            style={{ color: T.accent1 }}
          >
            {num}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-kodchasan text-lg font-semibold leading-snug">
            {label}
          </p>
          {hint && (
            <p
              className="mt-1 text-sm leading-relaxed"
              style={{ color: tint("80") }}
            >
              {hint}
            </p>
          )}
          <div className="mt-3">{children}</div>
          {error && (
            <p
              className="mt-2 text-sm font-semibold"
              style={{ color: T.accent2 }}
              role="alert"
            >
              {error}
            </p>
          )}
        </div>
      </div>
    </fieldset>
  );
}

export function ChoiceChips<T extends string>({
  name,
  options,
  value,
  onChange,
  stacked = false,
}: {
  name: string;
  options: readonly { value: T; label: string }[];
  value: string;
  onChange: (value: T) => void;
  /** One option per row, for labels too long to share a line on a phone. */
  stacked?: boolean;
}) {
  return (
    <div
      className={stacked ? "grid gap-2.5" : "flex flex-wrap gap-2.5"}
      role="radiogroup"
      aria-label={name}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`min-h-11 rounded-[var(--shift-chip-radius,4px)] py-2.5 text-base font-semibold transition-[background-color,box-shadow,color,scale] duration-150 active:scale-95 ${
              stacked ? "px-4 text-left" : "min-w-fit flex-1 px-3 sm:flex-none sm:px-5"
            }`}
            style={
              selected
                ? {
                    backgroundColor: T.text,
                    color: T.bg,
                    boxShadow: "var(--shift-chip-shadow, 3px 3px 2px 0 rgba(255,72,176,0.75))",
                  }
                : { backgroundColor: tint("0f"), color: tint("cc") }
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
