"use client";

import { thaiAgo } from "@/lib/next/world/dates";
import { isLive, problemOf, stageOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import styles from "./maker.module.css";

/** Earlier work and how it ended, stopped ones included. */
export function PastProjects({ teamId }: { teamId: string }) {
  const { world } = useWorld();
  const past = world.projects.filter((project) => project.teamId === teamId && !isLive(stageOf(world, project))).reverse();
  if (!past.length) return null;
  return (
    <section className={styles.section}>
      <h2>ที่ผ่านมา</h2>
      <ul className={styles.story}>
        {past.map((project) => {
          const end = project.decisions.at(-1)!;
          return (
            <li key={project.id}>
              <p>{problemOf(world, project.problemId)?.title}</p>
              <p className="nx-soft">
                {end.choice === "keep" ? "ใช้ต่อ" : "หยุดไว้"} เพราะ{end.why}
              </p>
              <p className="nx-small nx-soft">{thaiAgo(end.at, world.now)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
