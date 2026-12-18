import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { TrackLinkView } from "@/components/hackathon/elemental/TrackLinkView";
import { TrackStep } from "@/components/hackathon/elemental/TrackStep";
import { ELEMENTAL, thaiDateLine } from "@/components/hackathon/poster/elemental/facts";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteSky } from "@/components/site/SiteSky";
import { MISREG_TEXT } from "@/components/shift/ShiftRiso";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { elementalRegistrationOpen, normalizeSource } from "@/lib/hackathon/elemental/registration";
import posterBase from "@/lib/hackathon/elemental/share/poster-base.json";
import {
  demoPagesOn,
  elementalShareDescription,
  SHARE_DEMO_CODE,
  TEACHER_DEMO_CODE,
  type ShareKind,
} from "@/lib/hackathon/elemental/share";
import { CANONICAL_ORIGIN } from "@/lib/seo/canonical-origin";
import { findLinkKind } from "@/lib/supabase/hackathon-share-links";

import { ParticipantSignIn } from "./ParticipantSignIn";

// The nav button follows what is open today, not at build time.
export const dynamic = "force-dynamic";

const TITLE = `${ELEMENTAL.edition} Hackathon | ${ELEMENTAL.series}`;
const DESCRIPTION = elementalShareDescription();

const BASE_METADATA: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Tracked links (?src=ig) are the same page.
  alternates: { canonical: "/hackathon/elemental" },
  // Without these, link previews used the site-wide PassionSeed title.
  openGraph: { type: "website", siteName: "PassionSeed", locale: "th_TH", title: TITLE, description: DESCRIPTION, url: "/hackathon/elemental" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** A share link's tag: ?src=share-<code> (a student) or ?src=t-<code> (a teacher). */
const SHARE_SOURCE_RE = /^(share|t)-([0-9a-f]{8})$/;

/** Whether this code has a share link (the demo codes count where demo pages are on). */
async function linkKind(code: string): Promise<ShareKind | null> {
  if (demoPagesOn() && code === SHARE_DEMO_CODE) return "student";
  if (demoPagesOn() && code === TEACHER_DEMO_CODE) return "teacher";
  return findLinkKind(ELEMENTAL.slug, code);
}

/**
 * A share link pasted in LINE previews as the sharer's own poster: for
 * ?src=share-<code> or ?src=t-<code> whose code has a link, og:image is that
 * poster's 1200×630 crop (the poster route's ?format=og). Anything else, or
 * any error, keeps the page's own card.
 */
export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const match = first((await searchParams).src)?.match(SHARE_SOURCE_RE);
  if (!match) return BASE_METADATA;
  const code = match[2];
  try {
    if (!(await linkKind(code))) return BASE_METADATA;
  } catch {
    return BASE_METADATA;
  }
  const image = {
    url: `/api/hackathon/elemental/share/poster/${code}?v=${posterBase.version}&format=og`,
    width: 1200,
    height: 630,
    alt: `โปสเตอร์ ${ELEMENTAL.edition} Hackathon No. ${code.toUpperCase()}`,
  };
  return {
    ...BASE_METADATA,
    openGraph: { ...BASE_METADATA.openGraph, images: [image] },
    twitter: { ...BASE_METADATA.twitter, images: [image.url] },
  };
}

/**
 * Event data for Google (schema.org Event), all from facts.ts. The event is
 * over: EventScheduled is still right (it ran as planned), and the past
 * dates say it has happened. Mixed: online
 * on Discord until Demo Day, which is onsite. The Discord link isn't public,
 * so the online location is this page. No street address is on record for
 * the Demo Day venue, so it gives only the city.
 */
function eventSchema(open: boolean) {
  const page = `${CANONICAL_ORIGIN}/hackathon/elemental`;
  const offer = (name: string, price: number) => ({
    "@type": "Offer",
    name,
    price,
    priceCurrency: "THB",
    url: `${CANONICAL_ORIGIN}/hackathon/join`,
    availability: open ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
    validThrough: `${ELEMENTAL.registrationClosesOn}T23:59:59+07:00`,
  });
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${ELEMENTAL.edition} Hackathon`,
    description: DESCRIPTION,
    startDate: ELEMENTAL.startDate,
    endDate: ELEMENTAL.endDate,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    location: [
      { "@type": "VirtualLocation", url: page },
      {
        "@type": "Place",
        name: ELEMENTAL.demoDay.venueEn,
        address: { "@type": "PostalAddress", addressLocality: ELEMENTAL.demoDay.city, addressCountry: ELEMENTAL.demoDay.country },
      },
    ],
    // The link preview (./opengraph-image.ts): the key-visual.webp poster still prints the old dates.
    image: [`${CANONICAL_ORIGIN}/hackathon/elemental/opengraph-image`],
    url: page,
    inLanguage: "th",
    organizer: { "@type": "Organization", "@id": `${CANONICAL_ORIGIN}/#organization`, name: "PassionSeed", url: CANONICAL_ORIGIN },
    offers: [offer("สมัครคนเดียว", ELEMENTAL.priceBaht), offer("มากับเพื่อน (ต่อคน)", ELEMENTAL.groupPriceBaht)],
  };
}

/** No lower than the sky picture is tall on a wide screen (as on /about). */
const HORIZON = "clamp(280px, 40svh, 340px)";

/** "ส. 12 ธ.ค. 2569 · ตึก CSII จุฬาฯ", from facts.ts. */
function demoDayLine(): string {
  const { date, venueTh } = ELEMENTAL.demoDay;
  return `${formatThaiDate(date)} ${Number(date.slice(0, 4)) + 543} · ${venueTh}`;
}

/**
 * ELEMENTAL's permanent home. The hackathon is over (Demo Day was the last
 * day), so the page is now a short way into the gallery, plus the
 * participants' way back to their team space. The old landings
 * (ElementalLanding, ElementalLandingClassic) and the A/B test are no longer
 * rendered here. Metadata, event data and link tracking stay.
 */
export default async function ElementalPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const src = normalizeSource(first(params.src) ?? first(params.utm_source));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(eventSchema(elementalRegistrationOpen())) }} />
      <TrackStep step="landing" source={src} />
      <TrackLinkView source={src} />
      <SiteChrome src="elemental" underNav>
        <main>
          <section className="relative overflow-hidden" style={{ "--horizon": HORIZON } as CSSProperties}>
            <SiteSky />
            <div className="site-wrap relative">
              <div className="flex flex-col items-center justify-start pb-10 pt-24 text-center sm:pt-28" style={{ minHeight: HORIZON }}>
                <h1 className="site-display" style={MISREG_TEXT}>{ELEMENTAL.edition} Hackathon</h1>
                <p className="mt-3 font-kodchasan text-xl font-bold sm:text-2xl" style={MISREG_TEXT}>{thaiDateLine()}</p>
              </div>
              <div className="flex flex-col items-center pb-20 pt-12 text-center sm:pb-28 sm:pt-16">
                <p className="site-body max-w-xl">{ELEMENTAL.taglineTh.join(" ")}</p>
                <p className="site-muted mt-2 max-w-xl text-[15px]">
                  {ELEMENTAL.series} · Demo Day {demoDayLine()}
                </p>
                <div className="mt-8 flex w-full max-w-xs flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
                  <Link href="/hackathon/elemental/gallery" className="site-button">
                    ดูผลงาน
                  </Link>
                  <ParticipantSignIn />
                </div>
                <p className="site-muted mt-10 max-w-md text-[15px]">ผลงานของทีมที่แก้ปัญหาสิ่งแวดล้อมตามธาตุ น้ำ ดิน ลม ไฟ และอีเธอร์</p>
              </div>
            </div>
          </section>
        </main>
      </SiteChrome>
    </>
  );
}
