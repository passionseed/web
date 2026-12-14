import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import { rfwNextSteps } from "./RfwNextSteps";
import { BODY_FONT, LINE, Section, SectionTitle } from "./parts";

/** From sign-up to the first session: what a student does and what the team does, in order. */
export function RfwSteps() {
  const steps = ["ทิ้งชื่อกับเบอร์ไว้ในฟอร์ม", ...rfwNextSteps()];
  return (
    <Section track="steps">
      <SectionTitle>สมัครแล้วเกิดอะไรต่อ</SectionTitle>
      <ol className={`mt-12 grid border-t ${LINE} sm:grid-cols-2 lg:grid-cols-4`}>
        {steps.map((step, i) => (
          <li
            key={step}
            className={`border-b ${LINE} py-6 sm:pr-6 lg:border-b-0 ${i > 0 ? `lg:border-l lg:pl-6` : ""}`}
          >
            <span
              className="block text-4xl"
              style={{ fontFamily: EL_FONT.display, fontWeight: 200, color: i === 0 ? EL.flameCore : "#faf8f4" }}
            >
              {i + 1}
            </span>
            <p className="mt-3 text-base leading-relaxed text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
              {step}
            </p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
