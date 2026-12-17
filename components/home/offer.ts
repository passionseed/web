import { RFW, priceLine } from "@/components/request-for-winners/facts";
import { HOME_HERO, HOME_SHIFT_NEXT } from "@/lib/content/home";
import type { HomeLead } from "@/lib/content/home-lead";
import { bangkokToday, formatThaiDate, formatThaiDateRange } from "@/lib/content/shift-cohort";
import { NEXT_ROUND_NAME } from "@/lib/content/shift-next";

const WEEKDAYS_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

/** What the lead is, in short facts: name and who, then when and how much. Every fact comes from its own data. */
export function offerLines(lead: HomeLead, now: Date): { name: string; facts: string[] } {
  switch (lead.kind) {
    case "shift-high": {
      // Once the round has started, its start date stops being news.
      const starts = RFW.startsOn && bangkokToday(now) <= RFW.startsOn ? `เริ่ม ${formatThaiDate(RFW.startsOn)}` : null;
      return {
        name: `SHIFT High สำหรับ ${HOME_HERO.grades}`,
        facts: [`ออนไลน์ ${RFW.weeks} สัปดาห์`, starts, priceLine(RFW.priceBaht)].filter((f): f is string => Boolean(f)),
      };
    }
    case "shift": {
      const { name, startDate, endDate, priceBaht } = lead.cohort;
      return {
        name: `${name} สำหรับ ${HOME_HERO.grades}`,
        facts: [formatThaiDateRange(startDate, endDate), `฿${priceBaht.toLocaleString("en-US")}`],
      };
    }
    case "shift-next":
      return { name: `${NEXT_ROUND_NAME} สำหรับ ${HOME_HERO.grades}`, facts: [HOME_SHIFT_NEXT.status, HOME_SHIFT_NEXT.free] };
  }
}

/** "จ. พ. ส. 19:00 น. บน Discord", from facts.ts. Null while a part is unknown. */
export function meetingLine(facts = RFW): string | null {
  if (!facts.sessionWeekdays || !facts.sessionTime || !facts.formatTh) return null;
  return `ทุก ${facts.sessionWeekdays.map((d) => WEEKDAYS_TH[d]).join(" ")} เวลา ${facts.sessionTime} น. ${facts.formatTh}`;
}

/** "฿499 ตลอด 4 สัปดาห์ จ่ายครั้งเดียวผ่าน PromptPay", from facts.ts. Null while the price is unknown. */
export function costLine(facts = RFW): string | null {
  const price = priceLine(facts.priceBaht);
  if (!price) return null;
  return [`SHIFT High ${price} ตลอด ${facts.weeks} สัปดาห์`, facts.payTh].filter(Boolean).join(" ");
}
