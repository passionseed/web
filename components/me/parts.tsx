import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import type { MeLink } from "@/lib/me/types";

import s from "./me.module.css";

/** Pages of ours that open in place; anything else (Discord, a student's prototype) opens beside /me. */
export function Go({ link, className, children }: { link: MeLink; className: string; children?: ReactNode }) {
  if (/^https?:/.test(link.href)) {
    return (
      <a className={className} href={link.href} target="_blank" rel="noopener noreferrer">
        {children ?? link.label}
      </a>
    );
  }
  return (
    <Link className={className} href={link.href}>
      {children ?? link.label}
    </Link>
  );
}

export function MainButton({ link }: { link: MeLink }) {
  return (
    <Go link={link} className={s.button}>
      {link.label}
      <ArrowRight className="h-5 w-5" aria-hidden="true" />
    </Go>
  );
}

export function Links({ links }: { links: MeLink[] }) {
  if (links.length === 0) return null;
  return (
    <ul className={s.links}>
      {links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          <Go link={link} className={s.link} />
        </li>
      ))}
    </ul>
  );
}

export function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section className={s.section} id={id}>
      <h2 className={s.heading}>{title}</h2>
      {children}
    </section>
  );
}

/** The next session and the way into it. Nothing when neither is known. */
export function NextSession({ session, discord }: { session: string | null; discord: string | null }) {
  if (!session && !discord) return null;
  return (
    <>
      {session && <p className={s.lead}>{session}</p>}
      {session && <p className={s.text}>เจอกันทั้งรอบ บน Discord</p>}
      {discord && <Links links={[{ href: discord, label: "เข้าห้อง Discord" }]} />}
    </>
  );
}
