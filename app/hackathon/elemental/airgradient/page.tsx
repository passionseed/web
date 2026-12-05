import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";

import {
  AIRGRADIENT_LOGO,
  DOCS,
  GATE_COPY,
  KIT_COMMON,
  KIT_PHOTO_CREDIT,
  KIT_SPEC_NOTE,
  KITS,
  KITS_PHOTO,
  PAGE_PATH,
  QA,
  RULES,
  SPONSORS,
  STATUS_COPY,
  TIMELINE,
} from "@/components/hackathon/elemental/airgradient/copy";
import { KitRequestForm } from "@/components/hackathon/elemental/airgradient/KitRequestForm";
import { Body, EditorialLink, Fine, H1, H2, ItemTitle, Page, PrimaryButton, SkyBand, Tag, v } from "@/components/hackathon/elemental/share/ui";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { loadKitContext, type KitContext } from "@/lib/supabase/elemental-kit-requests";
import { createClient } from "@/utils/supabase/server";

// Who is signed in, their team and the deadline change per request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ขอบคุณ AirGradient | ${ELEMENTAL.edition} Hackathon`,
  description: "เครื่องวัดคุณภาพอากาศ AirGradient 5 เครื่อง ให้ทีมยืมใช้สร้างงาน",
  robots: { index: false, follow: false },
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="mt-12 border-t pt-8" style={{ borderColor: v.rule }}>
      <H2 id={`${id}-title`}>{title}</H2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** A cream tile, so dark and coloured logos read on the dark ground. */
function LogoTile({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative rounded-[2px] ${className ?? ""}`} style={{ backgroundColor: EL.cream }}>
      <Image src={src} alt={alt} fill sizes="(min-width: 640px) 160px, 40vw" className="object-contain p-3" />
    </div>
  );
}

function ThankYou() {
  return (
    <section aria-labelledby="thanks-title">
      <LogoTile src={AIRGRADIENT_LOGO} alt="AirGradient" className="h-28 w-full sm:h-32" />
      <h2 id="thanks-title" className="mt-6 text-balance" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 26, lineHeight: 1.3 }}>
        ขอบคุณ AirGradient ที่ส่งเครื่องวัดคุณภาพอากาศ 5 เครื่องมาให้ทีมใช้สร้างงานจริง
      </h2>
      <div className="mt-8">
        <Fine>ขอบคุณสปอนเซอร์</Fine>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SPONSORS.map((s) => (
            <li key={s.name}>
              <LogoTile src={s.logo} alt={s.name} className="h-20" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Kits() {
  return (
    <Section id="kits" title="เครื่องที่มี">
      <figure className="mb-6">
        <Image
          src={KITS_PHOTO.src}
          alt={KITS_PHOTO.alt}
          width={1100}
          height={1021}
          sizes="(min-width: 640px) 576px, 100vw"
          className="h-auto w-full rounded-[2px]"
        />
        <figcaption className="mt-2">
          <Fine>{KITS_PHOTO.caption}</Fine>
        </figcaption>
      </figure>
      <ul className="space-y-5">
        {KITS.map((k) => (
          <li key={k.type} className="border-l-2 pl-4" style={{ borderColor: k.type === "outdoor" ? EL.toxicCyan : EL.ash }}>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <ItemTitle>{k.name}</ItemTitle>
              <Tag>{`${k.where} × ${k.count}`}</Tag>
            </div>
            <div className={`mt-3 grid gap-2 ${k.photos.length > 1 ? "sm:grid-cols-2" : ""}`}>
              {k.photos.map((p) => (
                <Image
                  key={p.src}
                  src={p.src}
                  alt={p.alt}
                  width={p.width}
                  height={p.height}
                  sizes={k.photos.length > 1 ? "(min-width: 640px) 280px, 100vw" : "(min-width: 640px) 560px, 100vw"}
                  className="h-auto w-full rounded-[2px] bg-white"
                />
              ))}
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              {k.points.map((point) => (
                <li key={point}>
                  <Body as="span">{point}</Body>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <Body secondary className="mt-5">
        {KIT_COMMON}
      </Body>
      <Fine>{KIT_SPEC_NOTE}</Fine>
      <Fine>{KIT_PHOTO_CREDIT}</Fine>
    </Section>
  );
}

function Docs() {
  return (
    <Section id="docs" title="เอกสารและโอเพนซอร์ส">
      <ul className="divide-y" style={{ borderColor: v.ruleSoft }}>
        {DOCS.map((d) => (
          <li key={d.href} className="py-3">
            <EditorialLink href={d.href} external size="sm">
              {d.label}
            </EditorialLink>
            <Fine>{d.note}</Fine>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Rules() {
  return (
    <Section id="rules" title="กติกา">
      <ul className="list-disc space-y-2 pl-5">
        {RULES.map((r) => (
          <li key={r}>
            <Body as="span">{r}</Body>
          </li>
        ))}
      </ul>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {TIMELINE.map((t) => (
          <div key={t.what} className="contents">
            <dt>
              <Tag tone="text" bracket={false}>
                {t.when}
              </Tag>
            </dt>
            <dd>
              <Body as="span">{t.what}</Body>
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-8">
        <ItemTitle as="h3">{QA.title}</ItemTitle>
        <Body className="mt-1">
          {QA.when} {QA.where}
        </Body>
        <div className="mt-1">
          <EditorialLink href={QA.href} size="sm">
            {QA.link}
          </EditorialLink>
        </div>
      </div>
    </Section>
  );
}

function Note({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div>
      <ItemTitle as="p">{title}</ItemTitle>
      <Body secondary className="mt-1">
        {body}
      </Body>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

function RequestArea({ ctx }: { ctx: KitContext }) {
  const { gate } = ctx;
  switch (gate.kind) {
    case "signed_out":
      return (
        <Note
          {...GATE_COPY.signedOut}
          action={
            <PrimaryButton href={`/login?next=${encodeURIComponent(PAGE_PATH)}`} full>
              {GATE_COPY.signedOut.button}
            </PrimaryButton>
          }
        />
      );
    case "not_found":
      return <Note {...GATE_COPY.notFound} />;
    case "no_team":
      return <Note {...GATE_COPY.noTeam} />;
    case "no_element":
      return (
        <Note
          title={GATE_COPY.noElement.title}
          body={GATE_COPY.noElement.body}
          action={
            <EditorialLink href={GATE_COPY.noElement.href} size="sm">
              {GATE_COPY.noElement.link}
            </EditorialLink>
          }
        />
      );
    case "closed":
      return <Note {...GATE_COPY.closed} />;
    case "requested": {
      const r = ctx.request;
      if (!r) return null;
      return (
        <div>
          <ItemTitle as="p">{STATUS_COPY.title}</ItemTitle>
          <div className="mt-2 flex flex-wrap gap-x-3">
            <Tag tone="text">{STATUS_COPY.kit[r.kitType]}</Tag>
            <Tag tone={r.status === "approved" ? "action" : "secondary"}>
              {r.status === "approved" ? "ได้ยืม" : r.status === "declined" ? "ยังไม่ได้ยืม" : "รอผล"}
            </Tag>
          </div>
          <Body secondary className="mt-2">
            {STATUS_COPY[r.status]}
          </Body>
        </div>
      );
    }
    case "open":
      return <KitRequestForm boardAttached={Boolean(ctx.boardUrl)} />;
  }
}

/**
 * /hackathon/elemental/airgradient (Big, 2026-12-05): thanks AirGradient and
 * the sponsors, shows the 5 kits, their docs and the rules, and lets an Air
 * team ask for one kit until Sun 6 Dec 09:00 Bangkok.
 */
export default async function ElementalAirGradientPage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  let ctx: KitContext | null = null;
  try {
    ctx = await loadKitContext(user);
  } catch (error) {
    console.error("[kit requests] page context failed", error instanceof Error ? error.message : "error");
  }

  return (
    <Page surface="ground" sky={<SkyBand title={<H1>ขอบคุณ AirGradient</H1>} lead="เครื่องวัดคุณภาพอากาศให้ทุกทีมยืมใช้สร้างงาน" height={220} />}>
      <div lang="th">
        <ThankYou />
        <Kits />
        <Docs />
        <Rules />
        <Section id="request" title="ขอยืมเครื่อง">
          {ctx ? <RequestArea ctx={ctx} /> : <Body secondary>โหลดไม่สำเร็จ รีเฟรชเพื่อลองอีกครั้ง</Body>}
        </Section>
      </div>
    </Page>
  );
}
