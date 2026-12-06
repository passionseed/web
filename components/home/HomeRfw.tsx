import Image from "next/image";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { KEY_VISUAL_MEDIA } from "@/components/hackathon/elemental/media";
import { EditorialLink, PrimaryButton, Tag, surfaceVars } from "@/components/hackathon/elemental/share/ui";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { PAGE_COPY } from "@/components/request-for-winners/copy";
import { RFW, acceptingApplications, startsShort } from "@/components/request-for-winners/facts";

const CREAM_SOFT = "#d6d0c4";

/**
 * Home band for Request for Winners while its form is open (Big, 2026-12-06:
 * "put it on landing"). It sits right under the hero, in the /rfw page's
 * Elemental type and the calm valley, so the two read as one thing. Links
 * carry ?src=home so the admin list shows which applicants came from here.
 */
export function HomeRfw() {
  if (!acceptingApplications()) return null;
  const facts: [string, string][] = [
    ["สมัคร", "เปิดแล้ว"],
    ["ระยะเวลา", `${RFW.weeks} สัปดาห์`],
    ["เริ่ม", startsShort()],
  ];
  return (
    <section
      aria-labelledby="home-rfw-title"
      className={`${trirong.variable} ${shell.surface} relative border-y`}
      style={{ ...surfaceVars("ground"), backgroundColor: EL_GROUND.bg, color: EL.cream, borderColor: EL_GROUND.rule }}
    >
      <div className="mx-auto grid max-w-5xl items-stretch gap-0 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="relative h-36 md:order-2 md:h-auto">
          <Image src={KEY_VISUAL_MEDIA.scenePoster} alt="" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover object-[50%_30%]" />
          <div
            aria-hidden="true"
            className="absolute inset-0 md:hidden"
            style={{ background: `linear-gradient(to top, ${EL_GROUND.bg} 0%, rgba(12,13,12,0) 70%)` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden md:block"
            style={{ background: `linear-gradient(to right, ${EL_GROUND.bg} 0%, rgba(12,13,12,0) 45%)` }}
          />
        </div>

        <div className="px-5 pb-12 pt-4 sm:px-8 md:py-16">
          <h2 id="home-rfw-title" style={{ fontFamily: EL_FONT.display, lineHeight: 1 }}>
            <span className="tracking-tight" style={{ fontSize: "clamp(2.25rem, 6vw, 3.5rem)", fontWeight: 200 }}>
              Request for{" "}
            </span>
            <span className="italic tracking-tight" style={{ fontSize: "clamp(2.4rem, 6.4vw, 3.75rem)", fontWeight: 300, color: EL.flameCore }}>
              Winners
            </span>
          </h2>
          <p className="mt-5 text-[clamp(1.2rem,2.6vw,1.6rem)] leading-snug" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
            {PAGE_COPY.headline[0]}
            <br />
            {PAGE_COPY.headline[1]}
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: CREAM_SOFT }}>
            {PAGE_COPY.pitch(RFW.weeks)}
          </p>

          <dl className="mt-7 grid max-w-md grid-cols-3 gap-4 border-t pt-5" style={{ borderColor: EL_GROUND.rule }}>
            {facts.map(([tag, value]) => (
              <div key={tag} className="min-w-0">
                <dt>
                  <Tag>{tag}</Tag>
                </dt>
                <dd className="mt-1" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 20, lineHeight: 1.3 }}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-8">
            <PrimaryButton href={`${RFW.path}?src=home#apply`} arrow>
              สมัคร {RFW.name}
            </PrimaryButton>
            <EditorialLink href={`${RFW.path}?src=home`} size="sm">
              ดูรายละเอียด
            </EditorialLink>
          </div>
        </div>
      </div>
    </section>
  );
}
