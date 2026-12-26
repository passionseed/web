import type { ReactNode } from "react";

import s from "./loop.module.css";

/** One closed row. `hint` is the latest fact inside, so most of the time nobody has to open it. */
export function Fold({ label, hint, children }: { label: string; hint?: string | null; children: ReactNode }) {
  return (
    <details className={s.fold}>
      <summary>
        {hint ? (
          <span>
            {label}
            <small>{hint}</small>
          </span>
        ) : (
          label
        )}
      </summary>
      {children}
    </details>
  );
}
