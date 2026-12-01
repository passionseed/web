"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { setDailyDm } from "@/app/shift/island/social-actions";
import type { DailyState } from "@/lib/shift-island/social";

import { COMMON } from "../copy";
import { SOCIAL } from "./copy";

/** The viewer's daily fact DM switch, shared by the settings line and the arrival pill. */
export interface DailyDm {
  /** A student on a database that has the daily DM: the switch shows. */
  shown: boolean;
  /** On unless the student turned it off (null, never chose, is on). */
  on: boolean;
  /** A change is being saved: the switch is greyed. */
  pending: boolean;
  /** Saves a change: shown at once, put back if the save fails. */
  set: (on: boolean) => void;
}

/**
 * The daily fact DM switch (20261130120000) for one page: the page's own
 * value, with the student's latest change over it until the refreshed page
 * carries it. Nothing shows for staff or on an older database (daily null).
 */
export function useDailyDm(daily: DailyState | null | undefined): DailyDm {
  const pageOn = daily?.dm ?? true;
  const [chosen, setChosen] = useState<boolean | undefined>(undefined);
  const [lastPageOn, setLastPageOn] = useState(pageOn);
  if (pageOn !== lastPageOn) {
    setLastPageOn(pageOn);
    setChosen(undefined);
  }
  const [pending, startSave] = useTransition();

  function set(on: boolean) {
    if (pending) return;
    setChosen(on);
    startSave(async () => {
      const result = await setDailyDm(on);
      if (result.ok) {
        toast.success(on ? SOCIAL.dailySaved.on : SOCIAL.dailySaved.off);
      } else {
        setChosen(undefined);
        toast.error(result.error || COMMON.failed);
      }
    });
  }

  return { shown: daily != null, on: chosen !== undefined ? chosen : pageOn, pending, set };
}
