"use client";

import { thaiAgo } from "@/lib/next/world/dates";
import { evidenceOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import styles from "./maker.module.css";

/** What has happened so far, newest first. */
export function Story({ projectId }: { projectId: string }) {
  const { world, me } = useWorld();
  const lines = [...evidenceOf(world, projectId)].reverse();
  if (!lines.length) return null;
  return (
    <ol className={styles.story} aria-label="ที่ทำมาแล้ว">
      {lines.map((line) => {
        const learned = readable(line.learned, world, me?.id ?? "");
        return (
          <li key={line.id}>
            <p>{line.what}</p>
            {learned && <p className="nx-hand">{learned}</p>}
            <p className="nx-small nx-soft">
              {thaiAgo(line.at, world.now)}
              {line.sample && " · ข้อมูลตัวอย่าง"}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
