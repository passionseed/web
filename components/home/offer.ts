import { RFW, priceLine } from "@/components/request-for-winners/facts";
import { HOME_SHIFT_NEXT } from "@/lib/content/home";
import type { HomeLead } from "@/lib/content/home-lead";
import { bangkokToday, formatThaiDate, formatThaiDateRange } from "@/lib/content/shift-cohort";

/** What the lead is, in two or three short facts: when and how much. Every fact comes from its own data. */
export function offerFacts(lead: HomeLead, now: Date): string[] {
  switch (lead.kind) {
    case "shift-high": {
      // Once the round has started, its start date stops being news.
      const starts = RFW.startsOn && bangkokToday(now) <= RFW.startsOn ? `เริ่ม ${formatThaiDate(RFW.startsOn)}` : null;
      return [`ออนไลน์ ${RFW.weeks} สัปดาห์`, starts, priceLine(RFW.priceBaht)].filter((f): f is string => Boolean(f));
    }
    case "shift": {
      const { startDate, endDate, priceBaht } = lead.cohort;
      return [formatThaiDateRange(startDate, endDate), `฿${priceBaht.toLocaleString("en-US")}`];
    }
    case "shift-next":
      return [HOME_SHIFT_NEXT.status, HOME_SHIFT_NEXT.free];
  }
}

/** "฿499 ตลอด 4 สัปดาห์ จ่ายครั้งเดียวผ่าน PromptPay", from facts.ts. Null while the price is unknown. */
export function costLine(facts = RFW): string | null {
  const price = priceLine(facts.priceBaht);
  if (!price) return null;
  return [`SHIFT High ${price} ตลอด ${facts.weeks} สัปดาห์`, facts.payTh].filter(Boolean).join(" ");
}
