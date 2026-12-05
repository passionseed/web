import { Fragment, type CSSProperties, type ReactNode } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import {
  AGE_GROUPS,
  AI_TOOLS_COPY as COPY,
  AI_TOOLS_RULES,
  NOT_RECOMMENDED,
  type AgeGroup,
  type Rich,
  type Tool,
} from "./ai-tools";
import { Body, DarkSlab, Fine, H1, H2, Page, Tag, v } from "./share/ui";

const display = (weight: 200 | 300 | 400, size: number, lineHeight: number): CSSProperties => ({
  fontFamily: EL_FONT.display,
  fontWeight: weight,
  fontSize: size,
  lineHeight,
});

/** A link to a tool's own site, in a new tab so the guide stays open. */
function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-1 underline-offset-4">
      {children}
    </a>
  );
}

/** A run of the draft's text: bold parts in 600 and the text colour, links to the tool's own site. */
function RichText({ rich }: { rich: Rich }) {
  return (
    <>
      {rich.map((s, i) => {
        if (typeof s === "string") return <Fragment key={i}>{s}</Fragment>;
        const text = s.strong ? (
          <strong className="font-semibold" style={{ color: v.text }}>
            {s.text}
          </strong>
        ) : (
          s.text
        );
        return s.href ? (
          <External key={i} href={s.href}>
            {text}
          </External>
        ) : (
          <Fragment key={i}>{text}</Fragment>
        );
      })}
    </>
  );
}

/** "13+" / "18+": the group's age, big, beside its heading. */
function AgeMark({ age, tone }: { age: number; tone: "text" | "action" }) {
  return (
    <span
      aria-hidden="true"
      className="shrink-0 tabular-nums"
      style={{ ...display(300, 56, 1), color: tone === "action" ? v.action : v.number, letterSpacing: "-0.02em" }}
    >
      {age}+
    </span>
  );
}

const host = (href: string) => new URL(href).hostname;

/** The age beside a tool's name: every 18+ tool, and an everyone tool with its own higher age (v0: 16+). */
function ToolAgeTag({ tool, adults }: { tool: Tool; adults: boolean }) {
  if (adults) return <Tag tone="action">18+</Tag>;
  if (tool.minAge) return <Tag tone="text">{`${tool.minAge}+`}</Tag>;
  return null;
}

/** One tool: the linked name (and its site), then each column. Stacked on a phone, a table row from sm. */
function ToolRow({ tool, adults, cols }: { tool: Tool; adults: boolean; cols: string }) {
  return (
    <li className={`grid gap-x-6 gap-y-3 border-t py-5 sm:py-6 ${cols}`} style={{ borderColor: v.rule }}>
      <div className="min-w-0">
        <h3 className="flex flex-wrap items-baseline gap-x-2" style={{ fontFamily: EL_FONT.body, fontWeight: 600, fontSize: 18, lineHeight: "28px" }}>
          <span>
            {tool.links.map((l, i) => (
              <Fragment key={l.href}>
                {i > 0 && ", "}
                <External href={l.href}>{l.name}</External>
              </Fragment>
            ))}
          </span>
          <ToolAgeTag tool={tool} adults={adults} />
        </h3>
        <p className="mt-0.5" style={{ fontFamily: EL_FONT.mono, fontSize: 13, lineHeight: "20px", color: v.fine }}>
          {tool.links.map((l, i) => (
            <Fragment key={l.href}>
              {i > 0 && " · "}
              <span className="whitespace-nowrap">{host(l.href)}</span>
            </Fragment>
          ))}
        </p>
      </div>
      <Column label={COPY.columns.free} rich={tool.free} />
      {tool.use && <Column label={COPY.columns.use} rich={tool.use} />}
    </li>
  );
}

/** A cell: its label shows on a phone (the header row names the columns from sm). */
function Column({ label, rich }: { label: string; rich: Rich }) {
  return (
    <div className="min-w-0">
      <span className="mb-1 block sm:sr-only">
        <Tag>{label}</Tag>
      </span>
      <Body>
        <RichText rich={rich} />
      </Body>
    </div>
  );
}

function AgeGroupBlock({ group }: { group: AgeGroup }) {
  const adults = group.minAge >= 18;
  const withUse = group.tools.some((t) => t.use);
  // Two columns leave room for the name and its [18+] on one line.
  const cols = withUse ? "sm:grid-cols-[10.5rem_minmax(0,1fr)_minmax(0,1fr)]" : "sm:grid-cols-[14rem_minmax(0,1fr)]";
  const headingId = `group-${group.id}`;
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-start gap-4 sm:gap-5">
        <AgeMark age={group.minAge} tone={adults ? "action" : "text"} />
        <div className="min-w-0 pt-1">
          <H2 id={headingId}>{group.title}</H2>
          {group.note && (
            <Body className="mt-1">
              <span style={{ color: v.secondary }}>{group.note}</span>
            </Body>
          )}
        </div>
      </div>
      <div aria-hidden="true" className={`mt-6 hidden gap-x-6 pb-2 sm:grid ${cols}`}>
        <Tag>{COPY.columns.tool}</Tag>
        <Tag>{COPY.columns.free}</Tag>
        {withUse && <Tag>{COPY.columns.use}</Tag>}
      </div>
      <ul className="mt-4 border-b sm:mt-0" style={{ borderColor: v.rule }}>
        {group.tools.map((t) => (
          <ToolRow key={t.id} tool={t} adults={adults} cols={cols} />
        ))}
      </ul>
    </section>
  );
}

/**
 * /hackathon/elemental/ai-tools: free AI coding tools for Elemental students,
 * split by age. Cream paper like the sign-up pages; the 18+ group sits in a
 * slab of the landing's dark ground with a big flame "18+", so a 14-year-old
 * can't mistake it for the everyone group. Copy and facts: ai-tools.ts.
 */
export function AiToolsGuide() {
  const [everyone, adults] = AGE_GROUPS;
  return (
    <Page surface="paper" back={{ href: "/hackathon/elemental", label: ELEMENTAL.edition }} wide wordmark={false}>
      <H1>{COPY.title}</H1>

      <section aria-labelledby="rules" className="mt-10">
        <H2 id="rules">{COPY.rulesTitle}</H2>
        <ol className="mt-4 border-b" style={{ borderColor: v.rule }}>
          {AI_TOOLS_RULES.map((rule, i) => (
            <li key={i} className="flex gap-4 border-t py-4" style={{ borderColor: v.rule }}>
              <span aria-hidden="true" className="w-6 shrink-0 tabular-nums" style={{ ...display(300, 28, 1), color: v.number }}>
                {i + 1}
              </span>
              <Body className="pt-0.5">
                <RichText rich={rule} />
              </Body>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-16 border-t-2 pt-8" style={{ borderColor: v.text }}>
        <AgeGroupBlock group={everyone} />
      </div>

      <DarkSlab className="mt-16 -mx-5 sm:mx-0">
        <div className="sm:p-2">
          <AgeGroupBlock group={adults} />
        </div>
      </DarkSlab>

      <section aria-labelledby="not-recommended" className="mt-16">
        <H2 id="not-recommended">{COPY.notRecommendedTitle}</H2>
        <ul className="mt-4 border-b" style={{ borderColor: v.rule }}>
          {NOT_RECOMMENDED.map((n) => (
            <li key={n.label} className="border-t py-4" style={{ borderColor: v.rule }}>
              <Body>
                <strong className="font-semibold">{n.label}:</strong> <span style={{ color: v.secondary }}>{n.text}</span>
              </Body>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-12 space-y-2">
        <Body secondary>{COPY.asOf}</Body>
        <Fine>{COPY.source}</Fine>
      </div>
    </Page>
  );
}
