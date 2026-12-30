"use client";

import { useState } from "react";

import { SHARE } from "@/lib/next/proof/copy";
import type { Person } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";

import css from "./proof.module.css";

/** On the maker's own page: who can see it now, and how to ask for more. Only a parent can say yes. */
export function ShareControl({ person }: { person: Person }) {
  const { act } = useWorld();
  const [problem, setProblem] = useState<string | null>(null);
  if (person.sharing === "asked" || person.sharing === "shared") return <p className={css.soft}>{SHARE[person.sharing]}</p>;
  const ask = () => {
    const result = act("askToShare", { makerId: person.id });
    setProblem(result.ok ? null : result.why);
  };
  return (
    <div>
      <p className={css.soft}>{SHARE.privateTitle}</p>
      {person.parentId ? (
        <button type="button" className={css.link} onClick={ask}>
          {SHARE.ask}
        </button>
      ) : (
        <p className={css.soft}>{SHARE.noParent}</p>
      )}
      {problem && (
        <p className={css.soft} role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
