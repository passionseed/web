"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { QA_LINK_LEAD_MS, qaEndMs, qaLengthLabel, qaStartMs, qaTimeLabel } from "@/lib/elemental/core/qa";
import { QA_COPY, elementTh } from "@/lib/hackathon/elemental/mentor-door";
import type { StudentQaSession } from "@/lib/hackathon/elemental/owner-qa-store";

import { Body, Fine, H2, ItemTitle, Tag, v } from "../share/ui";

/** Who may see Meet links: a signed-in paid student; not signed in; signed in but not a paid student; or unknown (the check failed). */
export type QaLinkAccess = "signed_out" | "not_student" | "student" | "unknown";

/** The next moment a row changes (a link window opens or a session ends), within the next 6 hours. */
function nextChange(sessions: readonly StudentQaSession[], now: number): number | null {
  const edges = sessions.flatMap((s) => [qaStartMs(s) - QA_LINK_LEAD_MS, qaEndMs(s)]).filter((t) => t > now && t - now < 6 * 60 * 60_000);
  return edges.length ? Math.min(...edges) : null;
}

/**
 * Every owner Q&A session, the team's element first (sorted by the page).
 * The server only puts a Meet link on a row inside its window, so the page
 * refreshes itself when the next window opens or a session ends.
 */
export function QaSchedule({
  sessions,
  element,
  access,
  now,
  failed = false,
}: {
  sessions: StudentQaSession[];
  element: string | null;
  access: QaLinkAccess;
  now: number;
  failed?: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    const at = nextChange(sessions, now);
    if (at === null) return;
    const timer = setTimeout(() => router.refresh(), at - now + 1_000);
    return () => clearTimeout(timer);
  }, [sessions, now, router]);

  return (
    <section className="mt-12" aria-labelledby="owner-qa">
      <H2 id="owner-qa">{QA_COPY.head}</H2>
      <Body className="mt-2">{QA_COPY.lead}</Body>
      <Fine className="mt-1">{QA_COPY.joinHow}</Fine>

      {failed ? (
        <Body className="mt-4" secondary>
          {QA_COPY.unavailable}
        </Body>
      ) : sessions.length === 0 ? (
        <Body className="mt-4" secondary>
          {QA_COPY.none}
        </Body>
      ) : (
        <ul className="mt-4">
          {sessions.map((s) => {
            const th = elementTh(s.element);
            const mine = Boolean(element && s.element === element);
            const ended = now >= qaEndMs(s);
            const inWindow = !ended && now >= qaStartMs(s) - QA_LINK_LEAD_MS;
            let status: ReactNode;
            if (ended) status = <Fine>{QA_COPY.ended}</Fine>;
            else if (access === "signed_out") status = <Fine>{QA_COPY.signInForLink}</Fine>;
            else if (access === "not_student") status = <Fine>{QA_COPY.studentsOnly}</Fine>;
            else if (access === "unknown") status = <Fine>{QA_COPY.linkOnDiscord}</Fine>;
            else if (s.meetUrl)
              status = (
                <a href={s.meetUrl} target="_blank" rel="noopener noreferrer" className="inline-block min-h-11 py-2 font-semibold underline underline-offset-4" style={{ color: v.action }}>
                  {QA_COPY.join}
                </a>
              );
            else status = <Fine>{inWindow ? QA_COPY.linkSoon : QA_COPY.linkLater}</Fine>;
            return (
              <li key={s.key} className="border-t py-4" style={{ borderColor: v.rule, opacity: ended ? 0.6 : 1 }}>
                <div className="flex flex-wrap items-center gap-2">
                  <ItemTitle as="p">{s.name}</ItemTitle>
                  {th ? <Tag>{`ธาตุ${th}`}</Tag> : null}
                  {mine ? <Tag>{QA_COPY.ownElement}</Tag> : null}
                </div>
                <Body secondary className="tabular-nums">
                  {qaTimeLabel(s)} · {qaLengthLabel(s.minutes)}
                </Body>
                <div className="mt-1">{status}</div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
