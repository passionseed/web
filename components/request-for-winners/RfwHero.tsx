import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW, maybeThaiDate, priceLine } from "./facts";
import { daysLeftToApply } from "./journey";
import { BODY_FONT, LINE, PRIMARY_BUTTON, TEXT_LINK } from "./parts";
import { ShiftNextHero } from "@/components/shift/next/ShiftNextHero";
import { RfwTopBar } from "./RfwTopBar";

type Stat = { value: string; label: string };

/** The three numbers a student and a parent ask first: how long, how much, until when. */
function heroStats(): Stat[] {
  const stats: Stat[] = [
    { value: `${RFW.weeks} สัปดาห์`, label: RFW.formatTh ?? "" },
  ];
  const price = priceLine(RFW.priceBaht);
  if (price) stats.push({ value: price, label: "จ่ายครั้งเดียว" });
  if (RFW.demoDayOn)
    stats.push({
      value: formatThaiDate(RFW.demoDayOn, false),
      label: "Demo Day",
    });
  return stats;
}

/** "ปิดรับสมัคร ส. 19 ธ.ค. 2569 · เหลืออีก 5 วัน", or "วันนี้วันสุดท้าย" on the day. */
export function deadlineLine(now: Date): string | null {
  const closes = maybeThaiDate(RFW.closesOn);
  if (!closes) return null;
  const left = daysLeftToApply(now);
  if (left === null) return `ปิดรับสมัครแล้ว ${closes}`;
  if (left === 1) return `ปิดรับสมัคร ${closes} · วันนี้วันสุดท้าย`;
  return `ปิดรับสมัคร ${closes} · เหลืออีก ${left} วัน`;
}

export function RfwHero({ now }: { now: Date }) {
  const stats = heroStats();
  const deadline = deadlineLine(now);
  return (
    <ShiftNextHero focusThailand destination="ประเทศไทย · ออนไลน์บน Discord">
      <div className="absolute inset-x-0 top-0 z-20">
        <RfwTopBar applyHref="#apply" />
      </div>
      {/* A scrim on the copy side, so the globe's bright dots never sit behind the numbers and the date. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 bg-[linear-gradient(180deg,transparent_28%,rgba(3,4,11,0.88)_58%,rgba(3,4,11,0.95)_100%)] lg:bg-[linear-gradient(90deg,rgba(3,4,11,0.92)_0%,rgba(3,4,11,0.78)_40%,rgba(3,4,11,0)_68%)]"
      />
      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-between px-5 pb-12 pt-24 sm:px-10 sm:pb-16 sm:pt-32">
        <div>
          <h1
            className="italic leading-[0.95]"
            style={{
              fontFamily: EL_FONT.display,
              fontWeight: 300,
              fontSize: "clamp(3.25rem, 9vw, 6.75rem)",
              color: EL.flameCore,
              letterSpacing: "-0.02em",
            }}
          >
            Request
            <br />
            for Winners
          </h1>
          <p
            className="mt-6 max-w-3xl text-[#faf8f4]"
            style={{
              fontFamily: EL_FONT.display,
              fontWeight: 200,
              fontSize: "clamp(1.6rem, 4.2vw, 3rem)",
              lineHeight: 1.25,
            }}
          >
            เคยชนะการแข่งขันมาแล้ว
            <br />
            เอาผลงานนั้นไปทำให้เป็นธุรกิจจริง
          </p>
        </div>

        <div>
          <dl
            className={`mt-12 grid grid-cols-3 border-y ${LINE}`}
          >
            {stats.map((s, i) => (
              <div
                key={s.value}
                className={`flex flex-col-reverse justify-end py-5 pr-3 ${
                  i > 0 ? `border-l ${LINE} pl-4 sm:pl-8` : ""
                }`}
              >
                <dt
                  className="mt-2 text-xs text-[#e8e3d9]/80 sm:text-sm"
                  style={{ fontFamily: BODY_FONT }}
                >
                  {s.label}
                </dt>
                <dd
                  className="text-[#faf8f4]"
                  style={{
                    fontFamily: EL_FONT.display,
                    fontWeight: 300,
                    fontSize: "clamp(1.35rem, 4vw, 2.75rem)",
                    lineHeight: 1.1,
                  }}
                >
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-8">
            <a
              href="#apply"
              data-rfw-cta="hero"
              className={PRIMARY_BUTTON}
              style={{ fontFamily: BODY_FONT, fontWeight: 600 }}
            >
              สมัคร {RFW.name}
            </a>
            <Link
              href="/request-for-winners/parent"
              data-rfw-cta="hero_parent"
              className={TEXT_LINK}
              style={{ fontFamily: BODY_FONT }}
            >
              รายละเอียดสำหรับผู้ปกครอง
            </Link>
          </div>
          {deadline && (
            <p
              className="mt-6 text-sm"
              style={{ fontFamily: EL_FONT.mono, color: EL.flame }}
            >
              {deadline}
            </p>
          )}
        </div>
      </div>
    </ShiftNextHero>
  );
}
