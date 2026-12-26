import Link from "next/link";

import { RECORD } from "@/lib/next/proof/copy";
import type { World } from "@/lib/next/types";
import { cn } from "@/lib/utils";

import { openedFor } from "./because";
import css from "./proof.module.css";

/** The harder problems a team's proof has opened, each with what opened it. Nothing when there are none. */
export function OpenedList({ world, teamId }: { world: World; teamId: string }) {
  const opened = openedFor(world, teamId);
  if (!opened.length) return null;
  return (
    <section className={css.section}>
      <h2 className={cn(css.h2, "mb-3")}>{RECORD.opened}</h2>
      <ul className={css.plain}>
        {opened.map(({ problem, because }) => (
          <li key={problem.id}>
            <Link href={`/next/problems/${problem.id}`} className={css.link}>
              {problem.title}
            </Link>
            <p className={css.soft}>{RECORD.openedWhy(because.join(" และ "))}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
