import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { DeadlineLine } from "./DeadlineLine";
import { RFW } from "./facts";
import { BODY_FONT } from "./parts";
import { Offer } from "./RfwPaySheet";
import { RfwQuickForm } from "./RfwQuickForm";

const STEPS = ["กรอกชื่อกับเบอร์", "สแกน QR จ่ายด้วยแอปธนาคาร", "อัปโหลดสลิป"];

/**
 * The last screen: the same podium at dusk, the rocket gone and its trail
 * still in the sky, next to the form that pays. The picture is a still from
 * scripts/rfw/HeroStudio.tsx.
 */
export function RfwFinale() {
  return (
    <section className="relative overflow-hidden bg-[#17131a]">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-screen supports-[height:100svh]:h-[100svh] lg:!h-full">
        <picture>
          <source media="(min-width: 1024px)" srcSet="/request-for-winners/hero/wide-after.webp" />
          {/* Already sized and compressed: next/image adds nothing here. */}
          { }
          <img
            src="/request-for-winners/hero/tall-after.webp"
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-[50%_100%] lg:object-[0%_100%]"
          />
        </picture>
        <div className="absolute inset-x-0 top-0 h-[34%] bg-[linear-gradient(180deg,#05060c_4%,rgba(5,6,12,0.72)_45%,rgba(5,6,12,0))] lg:h-[24%]" />
        <div className="absolute inset-x-0 bottom-0 h-[14%] bg-[linear-gradient(0deg,#17131a,rgba(23,19,26,0))]" />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 sm:px-10 lg:flex lg:min-h-[max(100svh,56rem)] lg:items-center lg:justify-end lg:py-24">
        <div className="lg:w-[27rem]">
          {/* Phones: the picture gets its own screen, words in the dark above it, the form on the ground below. */}
          <p
            className="h-[84vh] supports-[height:100svh]:h-[84svh] pt-24 text-[#faf8f4] [text-shadow:0_2px_24px_rgba(20,14,40,0.7)] lg:h-auto lg:pb-7 lg:pt-0"
            style={{ fontFamily: EL_FONT.display, fontSize: "clamp(1.9rem, 3vw, 2.5rem)", fontWeight: 300, lineHeight: 1.25 }}
          >
            <span className="block">ชนะมาแล้ว</span>
            <span className="block whitespace-nowrap">อย่าให้ผลงานจบแค่บนเวที</span>
          </p>
          <div id="pay" data-rfw-section="pay" className="scroll-mt-20 border-t-2 border-[#ffd57a] bg-[#17131d] p-5 sm:p-8">
          <Offer />
          <ol className="mt-5 grid grid-cols-3 gap-3 border-y border-[#f3efe6]/15 py-3 text-xs leading-snug text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
            {STEPS.map((step, i) => (
              <li key={step}>
                <span className="mr-1 font-semibold text-[#ffd57a]">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-5">
            <RfwQuickForm />
          </div>
          <DeadlineLine className="mt-4 text-center text-sm text-[#ffd57a]" />
          </div>
        </div>
      </div>

      <footer
        className="relative mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-8 gap-y-3 px-5 pb-10 pt-12 text-sm text-[#e8e3d9] sm:px-10"
        style={{ fontFamily: BODY_FONT }}
      >
        <Link href="/" aria-label="PassionSeed หน้าแรก" className="mr-auto text-[22px] text-[#faf8f4]">
          <Wordmark />
        </Link>
        <a href={RFW.lineUrl} data-rfw-cta="footer_line" target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
          LINE @passionseed
        </a>
        <Link href="/request-for-winners/parent" data-rfw-cta="footer_parent" className="underline-offset-4 hover:underline">
          สำหรับผู้ปกครอง
        </Link>
        <Link href="/hackathon/elemental/sponsor" data-rfw-cta="footer_sponsor" className="underline-offset-4 hover:underline">
          ผู้สนับสนุน
        </Link>
      </footer>
    </section>
  );
}
