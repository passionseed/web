import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "./facts";
import { RFW_PROCESS } from "./journey";
import { BODY_FONT, LINE, Section, SectionTitle } from "./parts";
import { RfwRewind } from "./RfwScenes";

const PHASE_COLORS = [EL.toxicCyan, EL.flameCore];

/** A station on the rail: a ring (or a filled dot for Demo Day) on the line. */
function Stop({ color, filled = false }: { color: string; filled?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative z-10 block h-4 w-4 shrink-0 rounded-full border-2"
      style={{
        borderColor: color,
        backgroundColor: filled ? color : "#0c0d0c",
      }}
    />
  );
}

/** One leg of the journey: the stop, the stretch of rail down to the next stop (none after the last), then what happens there. */
function Leg({
  color,
  filled,
  last = false,
  children,
}: {
  color: string;
  filled?: boolean;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative grid grid-cols-[1rem_1fr] gap-x-5 pb-14 last:pb-0">
      {!last && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-[7px] top-6 w-px bg-[#f3efe6]/25"
        />
      )}
      <div className="pt-1.5">
        <Stop color={color} filled={filled} />
      </div>
      <div>{children}</div>
    </li>
  );
}

/**
 * The 4 weeks as a route: the contest project, two phases with five checks
 * each, then Demo Day, beside the valley that rewinds from wrecked to clean
 * as the route scrolls past.
 */
export function RfwProcess() {
  return (
    <Section track="process">
      <SectionTitle>
        {RFW.weeks} สัปดาห์
        <span
          className="block italic"
          style={{ fontWeight: 300, color: EL.flameCore }}
        >
          จากผลงานในการแข่งขัน{" "}
          <span className="whitespace-nowrap">สู่ธุรกิจจริง</span>
        </span>
      </SectionTitle>

      <div className="mt-14">
        <RfwRewind>
          <ol>
            <Leg color="#f3efe6">
              <p
                className="text-xl text-[#faf8f4] sm:text-2xl"
                style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
              >
                ผลงานที่ชนะมาแล้ว
              </p>
              <p
                className="mt-2 text-sm text-[#e8e3d9]/80"
                style={{ fontFamily: BODY_FONT }}
              >
                จุดเริ่มต้นคือสิ่งที่ทีมทำในการแข่งขัน
              </p>
            </Leg>

            {RFW_PROCESS.map((phase, i) => {
              const color = PHASE_COLORS[i];
              return (
                <Leg key={phase.key} color={color}>
                  <p
                    className="text-xs tracking-[0.06em]"
                    style={{ fontFamily: EL_FONT.mono, color }}
                  >
                    {String(i + 1).padStart(2, "0")} · {phase.titleEn}
                  </p>
                  <p
                    className="mt-2 text-2xl text-[#faf8f4] sm:text-3xl"
                    style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}
                  >
                    {phase.titleTh}
                  </p>
                  <ul className={`mt-5 border-t ${LINE}`}>
                    {phase.checks.map((check) => (
                      <li
                        key={check.en}
                        className={`grid grid-cols-[0.875rem_1fr] items-baseline gap-3 border-b ${LINE} py-3`}
                      >
                        <span
                          aria-hidden="true"
                          className="block h-2.5 w-2.5 border"
                          style={{ borderColor: color }}
                        />
                        <span>
                          <span
                            className="block text-base text-[#faf8f4]"
                            style={{ fontFamily: BODY_FONT }}
                          >
                            {check.th}
                          </span>
                          <span
                            className="mt-0.5 block text-xs text-[#e8e3d9]/60"
                            style={{ fontFamily: EL_FONT.mono }}
                          >
                            {check.en}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Leg>
              );
            })}

            <Leg color={EL.flame} filled last>
              <p
                className="text-xl sm:text-2xl"
                style={{
                  fontFamily: EL_FONT.display,
                  fontWeight: 300,
                  color: EL.flameCore,
                }}
              >
                Demo Day
              </p>
              {RFW.demoDayOn && (
                <p
                  className="mt-2 text-sm text-[#e8e3d9]/80"
                  style={{ fontFamily: BODY_FONT }}
                >
                  นำเสนอผลงาน{" "}
                  <span className="whitespace-nowrap">
                    {formatThaiDate(RFW.demoDayOn)}
                  </span>
                </p>
              )}
            </Leg>
          </ol>
        </RfwRewind>
      </div>
    </Section>
  );
}
