import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { PassionSeedWordmark } from "@/components/hackathon/PassionSeedWordmark";
import { SPONSORS } from "@/components/hackathon/elemental/airgradient/copy";
import { ELEMENT_DETAILS } from "@/components/hackathon/elemental/challenges";
import { GlyphTitle } from "@/components/hackathon/elemental/GlyphTitle";
import { Muted, Page } from "@/components/hackathon/elemental/research/ui";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, prizeTotal, thaiDateLine } from "@/components/hackathon/poster/elemental/facts";

export const metadata: Metadata = {
  title: "Press kit | Elemental Hackathon",
  description: "ข้อมูล รูป และวิดีโอของ Elemental Hackathon สำหรับสื่อ / Facts, images and video for press.",
  alternates: { canonical: "/hackathon/elemental/press" },
};

/**
 * Totals only, from Supabase on 2026-12-11: hackathon_event_registrations
 * (event_slug elemental-2026, paid_at set) and elemental_teams (status
 * active). Update both numbers and the date together.
 */
const TOTALS = { students: 503, teams: 134, asOfTh: "11 ธ.ค. 2569", asOfEn: "11 Dec 2026" };

/** Guests (press included) sign up here; the form already exists (HAC-121). */
const GUEST_FORM = "/hackathon/elemental/demo-day/guest";

/** Who to write to. The address the press invites went out from (Linear HAC-114). */
const PRESS_EMAIL = "bunyasit@passionseed.org";

const MEDIA = "/hackathon/elemental/media";

const DOWNLOADS: { label: string; href: string; note: string }[] = [
  { label: "Elemental Hackathon logo, transparent", href: "/hackathon/elemental/press/elemental-hackathon-logo.png", note: "PNG, 2432 px" },
  { label: "Elemental Hackathon logo, cream", href: "/hackathon/elemental/press/elemental-hackathon-logo-cream.png", note: "PNG, 2472 px" },
  { label: "Key visual 16:9", href: `${MEDIA}/key-visual.webp`, note: "WebP" },
  { label: "Key visual 9:16", href: `${MEDIA}/key-visual-9x16.webp`, note: "WebP" },
  { label: "Teaser video", href: `${MEDIA}/teaser.mp4`, note: "MP4, 5.7 MB" },
  { label: "Teaser video 9:16", href: `${MEDIA}/teaser-reels.mp4`, note: "MP4" },
  { label: "passionseed wordmark (cream, for dark grounds)", href: "/passionseed-wordmark.svg", note: "SVG" },
  { label: "passionseed logo", href: "/passionseed-logo.svg", note: "SVG" },
];

/** A sponsor's logo file, from the list the AirGradient page and the Q&A poster use. */
const logoOf = (name: string): string | undefined => SPONSORS.find((s) => s.name === name)?.logo;

/** Who gave what, as Big listed it on 2026-12-11. A sponsor without a logo file shows its name. */
const PRESS_SPONSORS: { name: string; gave: string; logo?: string }[] = [
  { name: "Yintian", gave: "LED screen" },
  { name: "AirGradient", gave: "5 air quality monitors worth ฿20,000, kits and mentors" },
  { name: "DHA Siamwalla", gave: "20 stationery sets worth ฿8,000" },
  { name: "GEPP Sa-Ard", gave: "฿5,000 cash, a judge and a staff member on the day" },
  { name: "AI-Kid School", gave: "฿1,000 cash" },
  { name: "RDCW Slip Verify", gave: "3,200 payment slip checks" },
  { name: "De La Lita", gave: "Snacks and the Earth prize" },
  { name: "Ichitan", gave: "Drinks" },
  { name: "Lactasoy", gave: "Drinks" },
  { name: "Cocori", gave: "Snacks" },
].map((s) => ({ ...s, logo: logoOf(s.name) }));

const SPONSOR_NAMES = PRESS_SPONSORS.map((s) => s.name);

/** CSII hosts Demo Day and sits beside our logo on the key poster. */
const PARTNER_LOGOS = [{ name: "CSII, Chulalongkorn University", logo: "/hackathon/partners/csii.png" }];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t pt-8" style={{ borderColor: `${EL.ink}22` }}>
      <h2 className="text-2xl sm:text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fact({ th, en, children }: { th: string; en: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-sm" style={{ fontFamily: EL_FONT.mono, color: EL.inkSoft }}>
        {th} / {en}
      </dt>
      <dd className="text-base leading-relaxed">{children}</dd>
    </div>
  );
}

const linkClass = "font-semibold underline underline-offset-4";

/** Press kit for the Elemental Hackathon and its Demo Day (Linear HAC-114). */
export default function ElementalPressPage() {
  const demo = ELEMENTAL.demoDay;
  return (
    <Page title="ข้อมูลสำหรับสื่อ / Press kit">
      <p
        aria-label={`${ELEMENTAL.edition} Hackathon`}
        className="whitespace-nowrap leading-none"
        style={{ fontFamily: EL_FONT.display, fontSize: "clamp(32px, 9vw, 58px)", fontWeight: 200 }}
      >
        <GlyphTitle />{" "}
        <span className="italic" style={{ fontSize: "0.83em", fontWeight: 300, marginLeft: "0.2em" }}>
          Hackathon
        </span>
      </p>
      <p className="text-lg leading-relaxed">
        {ELEMENTAL.taglineTh.join(" ")}
      </p>
      <Muted>
        Press kit. Everything on this page may be quoted and the images and video may be used, with credit to
        PassionSeed.
      </Muted>

      <Section title="ข้อเท็จจริง / Fact sheet">
        <dl className="divide-y" style={{ borderColor: `${EL.ink}22` }}>
          <Fact th="คืออะไร" en="What">
            แฮกกาธอน{ELEMENTAL.theme} ทีมนักเรียนสร้างผลงานแก้ปัญหาจริงใน 5 ธาตุ: น้ำ ดิน ลม ไฟ และอีเธอร์
            <br />
            <span style={{ color: EL.inkSoft }}>
              A hackathon where Thai high school teams build working fixes for real environmental problems, in five
              tracks: water, earth, air, fire and Aether (AI, social media and the harms of tech we don&apos;t notice).
            </span>
          </Fact>
          <Fact th="เมื่อไร" en="When">
            {thaiDateLine()} ออนไลน์ทาง Discord
            <br />
            <span style={{ color: EL.inkSoft }}>4 to 12 December 2026, online on Discord.</span>
          </Fact>
          <Fact th="Demo Day" en="Demo Day">
            ส. 12 ธ.ค. 2569 เวลา {demo.time} น. ที่ {demo.room}, {demo.buildingTh}
            <br />
            <span style={{ color: EL.inkSoft }}>
              Sat 12 Dec 2026, {demo.time}, {demo.room}, {demo.buildingEn}, {demo.address}.{" "}
              <a href={demo.mapsUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                Map
              </a>
            </span>
          </Fact>
          <Fact th="ใครแข่ง" en="Who">
            นักเรียน {ELEMENTAL.gradesTh} จากทั่วประเทศ ทีมละ {ELEMENTAL.teamMin} ถึง {ELEMENTAL.teamMax} คน
            <br />
            <span style={{ color: EL.inkSoft }}>Students in Grades 9 to 12 from anywhere in Thailand, in teams of 2 to 5.</span>
          </Fact>
          <Fact th="ตัวเลข" en="Numbers">
            นักเรียน {TOTALS.students.toLocaleString("en-US")} คน {TOTALS.teams} ทีม (ณ {TOTALS.asOfTh})
            <br />
            <span style={{ color: EL.inkSoft }}>
              {TOTALS.students} students in {TOTALS.teams} teams (as of {TOTALS.asOfEn}).
            </span>
          </Fact>
          <Fact th="รางวัล" en="Prizes">
            มูลค่ารวม {prizeTotal()} บาท
            <br />
            <span style={{ color: EL.inkSoft }}>
              ฿{prizeTotal()} in total: cash, Claude credit, and prizes in kind from{" "}
              {ELEMENTAL.sponsorPrizes.map((s) => s.sponsor).join(" and ")}.
            </span>
          </Fact>
          <Fact th="จัดโดย" en="Organiser">
            <Wordmark /> ซีรีส์ {ELEMENTAL.series}
          </Fact>
          <Fact th="ผู้สนับสนุน" en="Sponsors">
            {SPONSOR_NAMES.join(", ")}
          </Fact>
          <Fact th="เว็บไซต์" en="Website">
            <Link href="/hackathon/elemental" className={linkClass}>
              {ELEMENTAL.url}
            </Link>
          </Fact>
        </dl>
      </Section>

      <Section title="ห้าธาตุ / The five tracks">
        <ul className="space-y-8">
          {ELEMENTAL.elements.map((el) => {
            const detail = ELEMENT_DETAILS[el.key];
            return (
              <li key={el.key} className="space-y-3">
                <h3 className="text-xl" style={{ fontFamily: EL_FONT.display, fontWeight: 400 }}>
                  {el.th} / {el.en}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <Image
                    src={`${MEDIA}/elements/${el.key}-before.webp`}
                    alt={`${el.en}: the place before`}
                    width={640}
                    height={800}
                    className="h-auto w-full rounded-lg"
                  />
                  <Image
                    src={`${MEDIA}/elements/${el.key}-after.webp`}
                    alt={`${el.en}: the place after`}
                    width={640}
                    height={800}
                    className="h-auto w-full rounded-lg"
                  />
                </div>
                <p className="leading-relaxed">{detail.problemTh}</p>
                {detail.owner && (
                  <Muted>
                    เจ้าของโจทย์ / Problem owner: {detail.owner.name}
                    {detail.owner.detailTh ? ` (${detail.owner.detailTh})` : ""}
                  </Muted>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="มางาน Demo Day / Cover Demo Day">
        <p className="leading-relaxed">
          ทีมที่ได้รับเชิญขึ้นนำเสนอ แล้วเปิดบูธให้ชมผลงานและประกาศรางวัล สื่อลงชื่อล่วงหน้าเพื่อรับบัตรเข้างาน
        </p>
        <Muted>
          Invited teams pitch, then show their work at booths, then the awards. Sign up ahead so we can print your
          badge.
        </Muted>
        <Link
          href={GUEST_FORM}
          className="inline-flex min-h-12 items-center rounded-full px-6 py-3 font-semibold"
          style={{ backgroundColor: EL.flame, color: EL.flameWhite }}
        >
          ลงชื่อเข้างาน / Sign up as a guest
        </Link>
      </Section>

      <Section title="ก่อนเผยแพร่ / Before you publish">
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          <li>
            ผู้เข้าร่วมส่วนใหญ่อายุต่ำกว่า 18 ปี กรุณาไม่ระบุชื่อนักเรียน และใช้เฉพาะรูปที่ได้รับความยินยอม
            <br />
            <span style={{ color: EL.inkSoft }}>
              Most participants are under 18. Please don&apos;t name students, and use only photos taken with consent.
            </span>
          </li>
          <li>
            ผลงานพูดถึงปัญหา ไม่ได้กล่าวหาบริษัทหรือบุคคลใด
            <br />
            <span style={{ color: EL.inkSoft }}>
              The projects are about the problems, not accusations against any company or person.
            </span>
          </li>
        </ul>
      </Section>

      <Section title="ดาวน์โหลด / Downloads">
        <ul className="divide-y" style={{ borderColor: `${EL.ink}22` }}>
          {DOWNLOADS.map((d) => (
            <li key={d.href} className="flex items-center justify-between gap-4 py-3">
              <a href={d.href} download className={linkClass}>
                {d.label}
              </a>
              <span className="text-sm" style={{ fontFamily: EL_FONT.mono, color: EL.inkSoft }}>
                {d.note}
              </span>
            </li>
          ))}
        </ul>
        <Muted>The five before and after images above can be saved from this page.</Muted>
      </Section>

      <Section title="ผู้สนับสนุน / Sponsors">
        <ul className="divide-y">
          {PRESS_SPONSORS.map((s) => (
            <li key={s.name} className="flex items-center gap-4 py-3">
              <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-md bg-white p-1">
                {s.logo ? (
                  <Image src={s.logo} alt={s.name} width={80} height={48} className="max-h-10 w-auto object-contain" />
                ) : (
                  <span className="text-xs font-semibold">{s.name}</span>
                )}
              </span>
              <span>
                <span className="font-semibold">{s.name}</span>
                <span className="block text-sm" style={{ color: EL.inkSoft }}>
                  {s.gave}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="โลโก้ / Logos">
        <PassionSeedWordmark height={36} style={{ color: EL.ink }} />
        <Muted>
          Write our name as the wordmark above, not the icon plus typed text. Partner and sponsor logos below link to
          their files.
        </Muted>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[...PARTNER_LOGOS, ...PRESS_SPONSORS.flatMap((s) => (s.logo ? [{ name: s.name, logo: s.logo }] : []))].map((s) => (
            <li key={s.name}>
              <a
                href={s.logo}
                download
                className="flex h-24 items-center justify-center rounded-lg bg-white p-3"
                title={`${s.name} logo`}
              >
                <Image src={s.logo} alt={s.name} width={160} height={80} className="max-h-16 w-auto object-contain" />
              </a>
              <p className="mt-1 text-center text-xs" style={{ color: EL.inkSoft }}>
                {s.name}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="เกี่ยวกับเรา / About">
        <p className="leading-relaxed">
          <Wordmark /> runs short, hands-on camps where Thai students build real projects. Our main program is SHIFT, a
          7-day camp where students do a real-world project and put it to use. We don&apos;t give them ideas or teach
          too much, so they work with autonomy. Founded in 2025, based in Thailand.{" "}
          <Link href="/" className={linkClass}>
            passionseed.org
          </Link>
        </p>
      </Section>

      <Section title="ติดต่อ / Contact">
        <p>
          <a href={`mailto:${PRESS_EMAIL}`} className={linkClass}>
            {PRESS_EMAIL}
          </a>
        </p>
      </Section>
    </Page>
  );
}
