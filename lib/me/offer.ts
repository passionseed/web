/** The SHIFT round /me invites people to. Every fact comes from lib/content/shift-cohort.ts. Pure. */

import {
  bangkokToday,
  cohortDayCount,
  cohortPath,
  formatThaiDate,
  getOpenCohorts,
  pairPriceBaht,
  priceLabel,
  signupDateLabel,
} from "@/lib/content/shift-cohort";
import { ROUND_1_WINDOWS, type UniversityWindow } from "@/lib/content/tcas-dates";
import { withShiftSource } from "@/lib/shift/attribution";
import type { TcasYear } from "@/lib/tcas/year";

import { OFFER_COPY } from "./tcas-copy";
import { stillAhead } from "./time";
import type { MeLink } from "./types";

/** utm_source on both links, so a sign-up that began here can be counted. */
export const ME_SOURCE = "me-home";

export type ShiftOffer = {
  /** In phrases, each kept on one line where it fits. */
  title: string[];
  when: string[];
  price: string;
  /** Why it still helps someone in ม.6. Null unless a checked university date is after the round. */
  reason: string | null;
  apply: MeLink;
  details: MeLink;
};

/** Null when no round is taking sign-ups today: the page then goes on without it. */
export function shiftOffer(
  year: TcasYear | null,
  now: Date,
  windows: Record<number, UniversityWindow[]> = ROUND_1_WINDOWS,
): ShiftOffer | null {
  const today = bangkokToday(now);
  const [cohort] = getOpenCohorts(today);
  if (!cohort) return null;
  const pair = pairPriceBaht(cohort);
  const inTime = typeof year === "number" && stillAhead(windows[year], today).some((w) => w.end > cohort.endDate);
  return {
    title: OFFER_COPY.title(cohort.name, cohortDayCount(cohort)),
    when: OFFER_COPY.when(signupDateLabel(cohort), cohort.sessionTime),
    price: [priceLabel(cohort), ...(pair === null ? [] : [OFFER_COPY.pair(`฿${pair.toLocaleString("en-US")}`)]), OFFER_COPY.seats(cohort.seats)].join(" · "),
    reason: inTime ? OFFER_COPY.forM6(cohort.name, formatThaiDate(cohort.endDate, false)) : null,
    apply: { href: withShiftSource(cohort.applyUrl, ME_SOURCE), label: OFFER_COPY.apply(cohort.name) },
    details: { href: withShiftSource(cohortPath(cohort), ME_SOURCE), label: OFFER_COPY.details },
  };
}
