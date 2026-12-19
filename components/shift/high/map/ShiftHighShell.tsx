import Link from "next/link";
import type { ReactNode } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";

import s from "./map.module.css";

type Tab = "map" | "skills" | "mentor";

const TABS: { id: Tab; href: string; label: string }[] = [
  { id: "map", href: "/shift-high/map", label: "แผนที่" },
  { id: "skills", href: "/shift-high/skills", label: "สกิลของฉัน" },
  { id: "mentor", href: "/shift-high/mentor", label: "เมนเทอร์" },
];

export function ShiftHighShell({
  tab,
  title,
  lead,
  showMentor,
  children,
}: {
  tab: Tab;
  title: string;
  lead: string;
  showMentor: boolean;
  children: ReactNode;
}) {
  return (
    <main className={`${s.page} ${highAnuphan.variable}`}>
      <div className={s.wrap}>
        <nav className={s.nav} aria-label="SHIFT High">
          {TABS.filter((t) => t.id !== "mentor" || showMentor).map((t) => (
            <Link key={t.id} href={t.href} aria-current={t.id === tab ? "page" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        <h1 className={s.title}>{title}</h1>
        <p className={s.lead}>{lead}</p>
        {children}
      </div>
    </main>
  );
}
