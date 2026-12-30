"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Reason } from "@/lib/next/problems/reasons";
import { useWorld } from "@/lib/next/world/store";
import { PlaceView } from "../ui/PlaceView";
import styles from "./parts.module.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

/** The one thing to do on a screen. */
export const PRIMARY = "nx-btn nx-btn--wide";
export const QUIET = "nx-btn nx-btn--quiet";

export function Primary({ className, ...props }: ButtonProps) {
  return <button type="button" className={cn(PRIMARY, className)} {...props} />;
}

export function Quiet({ className, ...props }: ButtonProps) {
  return <button type="button" className={cn(QUIET, className)} {...props} />;
}

interface FrameProps {
  /** The building at the top: you walked in. */
  placeId?: string;
  back?: { href: string; label: string };
  children: ReactNode;
}

/** Like ui/Page, for pages whose heading is the thing waiting and changes as it's answered. */
export function Frame({ placeId, back = { href: "/next", label: "กลับไปที่ย่าน" }, children }: FrameProps) {
  const { ready } = useWorld();
  return (
    <>
      {placeId && <PlaceView placeId={placeId} />}
      <main className="nx-page">
        <Link href={back.href} className={cn("nx-btn--plain nx-small", styles.back)}>{back.label}</Link>
        {ready ? <div className={styles.frame}>{children}</div> : <div style={{ minHeight: 420 }} role="status" aria-label="กำลังเปิด" />}
      </main>
    </>
  );
}

/**
 * A heading. Thai has no spaces between words, so phones break lines in odd places:
 * a "|" marks where this one may break.
 */
export function Title({ children }: { children: string }) {
  return (
    <h1 className={styles.title}>
      {children.split("|").map((phrase, index) => <span key={index}>{phrase}</span>)}
    </h1>
  );
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className={styles.lead}>{children}</p>;
}

/** A part of a screen, set apart by space and a line, never by a box. */
export function Part({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.part}>
      {title && <h2 className={styles.partTitle}>{title}</h2>}
      {children}
    </section>
  );
}

interface ChoicesProps {
  legend: string;
  hideLegend?: boolean;
  options: Reason[];
  value: string | null;
  onChange: (id: string) => void;
  /** "rows" for sentences, "chips" for short words. */
  as?: "rows" | "chips";
}

/** Pick one. Real radio buttons underneath, so keyboards and screen readers work. */
export function Choices({ legend, hideLegend, options, value, onChange, as = "rows" }: ChoicesProps) {
  return (
    <fieldset className={styles.choices}>
      <legend className={cn(styles.legend, hideLegend && "sr-only")}>{legend}</legend>
      <div className={as === "rows" ? styles.rows : styles.chips}>
        {options.map((option) => (
          <label key={option.id} className={as === "rows" ? styles.row : styles.chip}>
            <input
              type="radio"
              name={legend}
              className="sr-only"
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            <span>{option.text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface AnswersProps {
  legend: string;
  options: Reason[];
  onAnswer: (id: string) => void;
}

/** A tap that answers at once. Real buttons, so arrow keys can never send anything. */
export function Answers({ legend, options, onAnswer }: AnswersProps) {
  return (
    <div className={styles.choices} role="group" aria-label={legend}>
      <p className={styles.legend}>{legend}</p>
      <div className={styles.rows}>
        {options.map((option) => (
          <button key={option.id} type="button" className={styles.answer} onClick={() => onAnswer(option.id)}>{option.text}</button>
        ))}
      </div>
    </div>
  );
}

interface WordsFieldProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  max?: number;
  rows?: number;
  /** Why it can't be sent, from the store. */
  problem?: string | null;
}

export function WordsField({ label, hint, value, onChange, placeholder, max = 140, rows = 2, problem }: WordsFieldProps) {
  return (
    <label className={styles.field}>
      <span className={styles.legend}>{label}</span>
      <textarea
        className="nx-input"
        rows={rows}
        maxLength={max}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(problem)}
      />
      {(problem || hint) && <small className={problem ? styles.problem : undefined}>{problem || hint}</small>}
    </label>
  );
}

/** What a grey button is still waiting for, right above it. */
export function Missing({ children }: { children: ReactNode }) {
  return children ? <p role="status" className={styles.missing}>{children}</p> : null;
}

/** Why something didn't go through, read out as it appears. */
export function Trouble({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className={styles.problem}>{children}</p> : null;
}
