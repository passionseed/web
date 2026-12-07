"use client";

import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, prizeTotal } from "@/components/hackathon/poster/elemental/facts";
import { ADULT_AGE } from "@/lib/hackathon/elemental/registration";

import { deadlineLineTh } from "./countdown";
import { elementalFaq } from "./elemental-faq";
import { Arrow } from "./share/Arrow";
import { EditorialLink } from "./share/ui";
import { trackCtaClick } from "./track";
import { useRegistrationCountdown } from "./use-countdown";

const BODY = EL_FONT.body;
const RULE = "border-[#1d211f]/20";
/** The landing's focus ring is flameCore, which vanishes on cream: ink here. */
const FOCUS_INK = "focus-visible:!outline-[#1d211f]";

/** A data label: brackets in Space Mono, the Thai label in Bai Jamjuree (Space Mono has no Thai). */
function Tag({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[13px]" style={{ color: EL.inkSoft }}>
      <span style={{ fontFamily: EL_FONT.mono, opacity: 0.7 }}>[</span>{" "}
      <span style={{ fontFamily: BODY }}>{children}</span>{" "}
      <span style={{ fontFamily: EL_FONT.mono, opacity: 0.7 }}>]</span>
    </p>
  );
}

/** What to have ready before pressing sign-up, each with a pixel bullet in an element colour. */
const CHECKLIST: { text: string; color: string }[] = [
  { text: "ชื่อ ชั้น อายุ โรงเรียน อีเมล และเบอร์โทร", color: EL.toxicCyan },
  { text: `ถ้าอายุต่ำกว่า ${ADULT_AGE} ปี: ชื่อและเบอร์ผู้ปกครอง`, color: EL.burnt },
  { text: "มากับเพื่อน หรือมาคนเดียว", color: EL.smoke },
  {
    text: "ผู้ปกครองเป็นคนจ่าย? สมัครเสร็จแล้วส่งหน้าจ่ายเงินให้ผู้ปกครองได้ ไม่ต้องสมัครใหม่",
    color: EL.flame,
  },
];

/**
 * The cream JOIN section of /hackathon/elemental: the decision block. One job,
 * signing up now, in the order a student decides: the price, what you can
 * win and how it's judged, the three real steps, what to have ready, then
 * the button with the deadline, the two policy lines and the FAQ.
 *
 * The steps follow the live sign-up (join/EventSummary.tsx, join/steps.tsx):
 * each person signs up and pays for themselves; the group is a team link, not
 * one slip. The cream section is the "healed" world, so nothing here glitches.
 * Every price, count and date comes from ELEMENTAL (facts.ts).
 */
export function JoinSection({ joinHref, open, shareLive = false }: { joinHref: string; open: boolean; shareLive?: boolean }) {
  const countdown = useRegistrationCountdown();
  const faq = elementalFaq();

  // The last line of steps 01 and 02 is the form's own (join/steps.tsx team card and review screen),
  // so nobody puts off signing up waiting for friends or for the money.
  const steps: [string, string][] = [
    ["สมัครของตัวเอง", "สร้างทีม แล้วส่งลิงก์ให้เพื่อนสมัครเอง หรือมาคนเดียวก็ได้ เราหาทีมให้ เพื่อนยังไม่ต้องสมัครตอนนี้"],
    [
      "สแกน QR พร้อมเพย์",
      `แต่ละคนจ่ายเอง คนละ ฿${ELEMENTAL.groupPriceBaht} (มาคนเดียว ฿${ELEMENTAL.priceBaht}) สมัครก่อน จ่ายทีหลังได้ ที่นั่งยืนยันเมื่อจ่ายแล้ว`,
    ],
    ["อัปโหลดสลิป", "ระบบตรวจสลิปให้ทันที แล้วยืนยันที่นั่งบนหน้าเว็บ"],
  ];

  return (
    <section id="join" className="py-24 sm:py-32" style={{ backgroundColor: EL.cream, color: EL.ink }}>
      <div className="mx-auto max-w-5xl px-5 sm:px-10">
        <h2
          className="text-4xl sm:text-6xl"
          style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.12 }}
        >
          มากับเพื่อน คนละ ฿{ELEMENTAL.groupPriceBaht}
        </h2>

        {/* Two numerals separated by one 1px ink rule */}
        <div className={`mt-12 grid grid-cols-1 border-y ${RULE} md:grid-cols-2`}>
          <div className="py-8 md:pr-10">
            <p
              style={{
                fontFamily: EL_FONT.display,
                fontSize: "clamp(5rem, 13vw, 9.5rem)",
                fontWeight: 200,
                lineHeight: 0.95,
              }}
            >
              ฿{ELEMENTAL.groupPriceBaht}
            </p>
            <p className="mt-3 text-base leading-relaxed" style={{ fontFamily: BODY, color: EL.inkSoft }}>
              ต่อคน ทีม {ELEMENTAL.teamMin}–{ELEMENTAL.teamMax} คน แต่ละคนจ่ายเอง
            </p>
          </div>

          <div className={`border-t ${RULE} py-8 md:border-l md:border-t-0 md:pl-10`}>
            <p
              style={{
                fontFamily: EL_FONT.display,
                fontSize: "clamp(4.2rem, 11vw, 8rem)",
                fontWeight: 200,
                lineHeight: 0.95,
                color: EL.inkSoft,
              }}
            >
              ฿{ELEMENTAL.priceBaht}
            </p>
            <p className="mt-3 text-base leading-relaxed" style={{ fontFamily: BODY, color: EL.inkSoft }}>
              สมัครคนเดียว เราช่วยจับคู่เข้าทีมให้ก่อนเริ่มแข่ง
            </p>
            {/* The buddy pass (BuddyPass.tsx): a paid solo invites one friend at the buddy price. */}
            <p className="mt-2 text-base leading-relaxed" style={{ fontFamily: BODY, color: EL.inkSoft }}>
              จ่ายครบแล้วได้บัตรเพื่อน 1 ใบ เพื่อนจ่ายแค่ ฿{ELEMENTAL.buddyPriceBaht} แทน ฿{ELEMENTAL.groupPriceBaht}
            </p>
          </div>
        </div>

        {/* Where the fee goes (Big, 2026-11-22): all of it, after the hackathon's costs, hosts Request for Winners. */}
        <p className="mt-6 max-w-2xl text-base leading-relaxed" style={{ fontFamily: BODY, color: EL.inkSoft }}>
          เราไม่เก็บกำไรจากงานนี้ ค่าสมัครที่เหลือหลังหักค่าจัดงาน นำไปจัด{" "}
          <Link href="/request-for-winners" className={`underline underline-offset-4 ${FOCUS_INK}`} style={{ color: EL.ink }}>
            Request for Winners
          </Link>{" "}
          ทั้งหมด ให้ผลงานที่ดีที่สุดได้ไปต่อจนเป็นธุรกิจจริง
        </p>

        {/*
          Who can join and the prizes (Angpao, 2026-11-24: "update hackathon
          info include participant education level and also prize"). The same
          facts as Instagram slide 2, all from facts.ts. The judging line is
          from Angpao's CampHub listing.
        */}
        <div className={`mt-12 grid grid-cols-1 border-y ${RULE} md:grid-cols-[1fr_1.5fr]`} id="who-and-prizes">
          <div className="py-8 md:pr-10">
            <Tag>ใครสมัครได้</Tag>
            <p className="mt-2 text-5xl sm:text-6xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.05 }}>
              {ELEMENTAL.gradesTh}
            </p>
            <p className="mt-3 text-base" style={{ fontFamily: BODY, color: EL.inkSoft }}>
              นักเรียนจากทั่วประเทศ ทีมละ {ELEMENTAL.teamMin}–{ELEMENTAL.teamMax} คน
            </p>
          </div>
          <div className={`border-t ${RULE} py-8 md:border-l md:border-t-0 md:pl-10`}>
            <Tag>รางวัลรวมมูลค่า {prizeTotal()} บาท</Tag>
            <dl
              className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-base sm:text-lg"
              style={{ fontFamily: BODY }}
            >
              {ELEMENTAL.prizes.map((p) => (
                <div key={p.place} className="contents">
                  <dt className="font-semibold">ที่ {p.place}</dt>
                  <dd style={{ color: EL.inkSoft }}>
                    {[p.cashBaht ? `เงินสด ฿${p.cashBaht.toLocaleString("en-US")}` : null, `เครดิต Claude ฿${p.creditBaht.toLocaleString("en-US")}`]
                      .filter(Boolean)
                      .join(" + ")}
                  </dd>
                </div>
              ))}
              <dt className="font-semibold">ผู้ชนะแต่ละธาตุ</dt>
              <dd style={{ color: EL.inkSoft }}>เครดิต Claude ฿{ELEMENTAL.elementPrizeCreditBaht.toLocaleString("en-US")}</dd>
              {ELEMENTAL.sponsorPrizes.map((s) => (
                <div key={s.sponsor} className="contents">
                  <dt className="font-semibold">{s.sponsor}</dt>
                  <dd style={{ color: EL.inkSoft }}>{s.th}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-[15px] leading-relaxed" style={{ fontFamily: BODY, color: EL.inkSoft }}>
              เกณฑ์การตัดสิน: ผลงานใช้ได้จริง หลักฐานจากผู้ใช้จริง ความเข้าใจปัญหา และการนำเสนอ
            </p>
          </div>
        </div>

        {/* The three steps of the live sign-up: each person signs up and pays for themselves. */}
        <ol className="mt-14 grid gap-8 sm:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className={`border-t ${RULE} pt-5`}>
              {/* Ember, not flame: flame on cream is under 3:1 (brand.ts). */}
              <p className="text-sm" style={{ fontFamily: EL_FONT.mono, color: EL.ember }}>
                0{i + 1}
              </p>
              <p className="mt-2 text-xl font-semibold" style={{ fontFamily: BODY }}>
                {title}
              </p>
              <p className="mt-1.5 text-[15px] leading-relaxed" style={{ fontFamily: BODY, color: EL.inkSoft }}>
                {body}
              </p>
            </li>
          ))}
        </ol>

        {/* What to have ready, so nobody stops halfway through the form. Plain lines, no cards. */}
        <div className="mt-14">
          <h3 className="text-lg font-semibold" style={{ fontFamily: BODY }}>
            เตรียมไว้ก่อนกดสมัคร
          </h3>
          <ul className="mt-4 space-y-3">
            {CHECKLIST.map((item) => (
              <li
                key={item.text}
                className="flex items-baseline gap-3 text-base leading-relaxed"
                style={{ fontFamily: BODY, color: EL.inkSoft }}
              >
                <span
                  aria-hidden
                  className="inline-block h-1.5 w-1.5 shrink-0 -translate-y-[3px]"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* The one solid action, with the deadline under it. */}
        <div className="mt-12">
          {open ? (
            <>
              <Link
                href={joinHref}
                data-cta="price"
                data-cta-solid
                onClick={() => trackCtaClick("price")}
                className={`inline-flex min-h-12 items-center justify-center gap-2 px-8 py-3 text-lg font-semibold transition-opacity hover:opacity-90 ${FOCUS_INK}`}
                style={{ fontFamily: BODY, backgroundColor: EL.ink, color: EL.cream }}
              >
                สมัคร <Arrow weight="bold" />
              </Link>
              <p className="mt-3 text-[15px]" style={{ fontFamily: BODY, color: EL.inkSoft }}>
                {deadlineLineTh()}
                {countdown ? ` · ${countdown}` : ""}
              </p>
            </>
          ) : (
            <p className="text-xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, color: EL.inkSoft }}>
              ปิดรับสมัครแล้ว
            </p>
          )}
        </div>

        {/* While sharing runs: the team board, as proof other students are in. */}
        {shareLive && (
          <div className="mt-10">
            <EditorialLink href="/hackathon/elemental/leaderboard">กระดานทีม</EditorialLink>
          </div>
        )}

        {/* Policy: two plain lines, no box, no icon. The parent line is in the checklist and the FAQ. */}
        <div
          className="mt-12 space-y-2 border-t border-[#1d211f]/15 pt-8 text-[15px] leading-relaxed"
          style={{ fontFamily: BODY, color: EL.inkSoft }}
        >
          <p>
            <strong className="font-semibold text-[#1d211f]">ไม่มีการคืนเงิน</strong> หลังชำระค่าสมัครแล้ว
          </p>
          <p>
            <strong className="font-semibold text-[#1d211f]">ขอแค่ชื่อโรงเรียน</strong> เราไม่ขอสำเนาบัตรประชาชน
          </p>
        </div>

        {/* FAQ: native <details>, so it works with the keyboard and before hydration. Answers: elemental-faq.ts. */}
        <div className="mt-14">
          <h3 className="text-2xl sm:text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.25 }}>
            คำถามที่พบบ่อย
          </h3>
          <div className={`mt-6 border-t ${RULE}`}>
            {faq.map((item) => (
              <details key={item.q} className={`group border-b ${RULE}`}>
                <summary
                  className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d211f] [&::-webkit-details-marker]:hidden"
                  style={{ fontFamily: BODY }}
                >
                  <span>{item.q}</span>
                  <span
                    aria-hidden
                    className="shrink-0 text-xl leading-none transition-transform group-open:rotate-45"
                    style={{ fontFamily: BODY, color: EL.inkSoft }}
                  >
                    +
                  </span>
                </summary>
                <p className="pb-5 pr-8 text-[15px]" style={{ fontFamily: BODY, color: EL.inkSoft, lineHeight: 1.6 }}>
                  {item.a}
                </p>
                {item.link && (
                  <p className="-mt-2 pb-5">
                    <EditorialLink href={item.link.href} size="sm" className={FOCUS_INK}>
                      {item.link.label}
                    </EditorialLink>
                  </p>
                )}
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
