"use client";

import type { ReactNode } from "react";

import styles from "@/components/site/tool.module.css";

import { BackButton } from "./back-button";

interface PhaseShellProps {
  title: string;
  subtitle?: string;
  backLabel: string;
  onBack: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Wider content (interests). Default = reading width. */
  wide?: boolean;
}

/**
 * Mobile-first phase frame: back alone on top, title stacked, optional sticky
 * footer CTA. The footer is solid, so answers never show through it.
 */
export function PhaseShell({
  title,
  subtitle,
  backLabel,
  onBack,
  children,
  footer,
  wide = false,
}: PhaseShellProps) {
  return (
    <section
      className={`mx-auto flex w-full flex-col ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      <BackButton label={backLabel} onClick={onBack} />
      <h1 className={`${styles.title} mt-2`}>{title}</h1>
      {subtitle ? <p className={styles.lead}>{subtitle}</p> : null}

      <div className="mt-7">{children}</div>

      {footer ? (
        <div className="sticky bottom-0 z-20 -mx-5 mt-6 border-t border-[var(--site-hair)] bg-[var(--site-ink)] px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:border-0 sm:p-0">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
