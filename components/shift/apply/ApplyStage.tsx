"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * Whether this visitor's application is in. The form knows; the poster, price
 * and offers around it are server-rendered and don't, so they sit inside
 * `BeforeApply` and leave once only paying and Discord are left to do.
 */
const ApplyStageContext = createContext<{ applied: boolean; setApplied: (applied: boolean) => void }>({
  applied: false,
  setApplied: () => {},
});

export function ApplyStage({ children }: { children: ReactNode }) {
  const [applied, setApplied] = useState(false);
  return <ApplyStageContext.Provider value={{ applied, setApplied }}>{children}</ApplyStageContext.Provider>;
}

/** Shows `children` until the application is in, then `after` (nothing by default). */
export function BeforeApply({ children, after = null }: { children: ReactNode; after?: ReactNode }) {
  return <>{useContext(ApplyStageContext).applied ? after : children}</>;
}

/** Tells the page around the form whether the application is in. */
export function useReportApplied(applied: boolean) {
  const { setApplied } = useContext(ApplyStageContext);
  useEffect(() => setApplied(applied), [applied, setApplied]);
}
