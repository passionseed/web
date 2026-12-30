import type { ReactNode } from "react";
import { Users } from "lucide-react";

import { T, tint } from "@/components/shift/theme/tokens";
import {
  pairDiscountBaht,
  pairPriceBaht,
  pairTotalDiscountBaht,
  type ShiftCohort,
} from "@/lib/content/shift-cohort";

/**
 * The pair offer: two friends who apply together each pay less
 * (pairDiscountBaht). Led with the total, because "ลดรวม" is the number that
 * makes someone send the link to a friend. Free rounds have no offer.
 */

const baht = (amount: number) => `฿${amount.toLocaleString("en-US")}`;

function OfferCard({ children }: { children: ReactNode }) {
  return (
    <div
      className="rounded-[var(--shift-card-radius,1rem)] bg-[var(--site-ink-raised,#14141c)] px-5 py-4 text-left"
    >
      {children}
    </div>
  );
}

function OfferHeadline({ cohort }: { cohort: ShiftCohort }) {
  return (
    <p className="flex items-center gap-2 text-lg font-semibold leading-relaxed">
      <Users className="h-5 w-5 shrink-0" style={{ color: T.accent3 }} aria-hidden="true" />
      ชวนเพื่อนมาสมัครเป็นคู่ ลดรวม {baht(pairTotalDiscountBaht(cohort))}
    </p>
  );
}

/** Above the apply form, so the applicant can bring someone before they start. */
export function BringAFriendBanner({ cohort }: { cohort: ShiftCohort }) {
  const pair = pairPriceBaht(cohort);
  if (pair === null) return null;
  return (
    <div className="mt-6">
      <OfferCard>
        <OfferHeadline cohort={cohort} />
        <p className="mt-1 leading-relaxed" style={{ color: tint("cc") }}>
          ลดคนละ {baht(pairDiscountBaht(cohort))} เหลือคนละ {baht(pair)} ต่างคนต่างกรอกใบสมัคร แล้วใส่ชื่อเพื่อนตอนแจ้งโอน
        </p>
      </OfferCard>
    </div>
  );
}
