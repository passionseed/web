"use client";

import { useState } from "react";
import { useAct } from "@/components/next/ui/useAct";
import type { Team } from "@/lib/next/types";
import { thaiAgo } from "@/lib/next/world/dates";
import { nickOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import styles from "./maker.module.css";

export function TeamNotes({ team, canWrite }: { team: Team; canWrite: boolean }) {
  const { world } = useWorld();
  const act = useAct();
  const [text, setText] = useState("");
  if (!canWrite && !team.notes.length) return null;
  return (
    <section className={styles.section}>
      <h2>โน้ตของทีม</h2>
      {canWrite && (
        <form
          className={styles.row}
          onSubmit={(event) => {
            event.preventDefault();
            if (act("addNote", { teamId: team.id, text }).ok) setText("");
          }}
        >
          <input className="nx-input" value={text} maxLength={200} aria-label="โน้ตใหม่" placeholder="กันลืม" onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="nx-btn nx-btn--quiet" disabled={!text.trim()}>
            จด
          </button>
        </form>
      )}
      {team.notes.length > 0 && (
        <ul className={`nx-paper ${styles.notes}`}>
          {[...team.notes].reverse().map((note) => (
            <li key={note.id}>
              <p className="nx-hand">{note.text}</p>
              <p className="nx-small nx-soft">
                {nickOf(world, note.byId)} · {thaiAgo(note.at, world.now)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
