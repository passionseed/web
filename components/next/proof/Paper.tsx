import Link from "next/link";
import type { ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { PAPER, RECORD } from "@/lib/next/proof/copy";
import type { Moment } from "@/lib/next/types";
import { cn } from "@/lib/utils";

import { TrustMark } from "./Marks";
import css from "./proof.module.css";

/** One sheet of paper. Everything a person wrote or confirmed sits on it. */
export function Paper({ children, className }: { children: ReactNode; className?: string }) {
  return <article className={cn(css.paper, css.sheet, className)}>{children}</article>;
}

export function Legend() {
  return (
    <div className={css.legend}>
      <span className={css.said}>
        <TrustMark trust="said" className="" /> {PAPER.legendPencil}
      </span>
      <span className={css.confirmed}>
        <TrustMark trust="confirmed" className="" /> {PAPER.legendInk}
      </span>
    </div>
  );
}

/** How to read the page, how far it goes, and what we don't claim. On every record, printed or not. */
export function Foot({ now }: { now: Moment }) {
  return (
    <footer className={css.foot}>
      <Legend />
      <p className={css.soft}>
        <Wordmark /> {PAPER.notChecked}
      </p>
      <p className={css.soft}>
        {PAPER.sample} · {PAPER.asOf(now)} · <Wordmark />
      </p>
    </footer>
  );
}

/** A page that isn't there, or isn't yours to read. */
export function Closed({ title, why }: { title: string; why: string }) {
  return (
    <Paper>
      <h1 className={css.h2}>{title}</h1>
      <p className={css.soft}>{why}</p>
      <Link href="/next" className={css.link}>
        {RECORD.back}
      </Link>
    </Paper>
  );
}
