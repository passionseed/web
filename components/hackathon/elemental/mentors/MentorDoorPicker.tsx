"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { DOOR_COPY, TOPIC_MAX, cleanTopic, mentorBusy, mentorCallName, mentorSubLine, type DoorMentorView, type MentorBusy } from "@/lib/hackathon/elemental/mentor-door";
import { mentorTimeLabel } from "@/lib/elemental/core/mentor";

import { Arrow, Body, Fine, H2, ItemTitle, PrimaryButton, SecondaryButton, StickyBar, Tag, v } from "../share/ui";
import shell from "../share/shell.module.css";

type Picked = { key: string; slot: string; mentorName: string };
type Result = { ok: boolean; text: string };

const TOPIC_ID = "mentor-talk-topic";

const BUSY_TEXT: Record<Exclude<MentorBusy, null>, string> = { busy: DOOR_COPY.busy, full: DOOR_COPY.full };

/** The mentor's photo, or their first letter on a cell when they added none. */
function Portrait({ mentor, className }: { mentor: DoorMentorView; className: string }) {
  if (mentor.photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mentor.photoUrl} alt="" loading="lazy" className={`${className} object-cover`} />;
  }
  return (
    <div aria-hidden="true" className={`${className} flex items-center justify-center`} style={{ background: v.cell }}>
      <span style={{ fontFamily: EL_FONT.display, fontWeight: 200, fontSize: 56, lineHeight: 1, color: v.secondary }}>{mentorCallName(mentor).trim().charAt(0).toUpperCase() || "M"}</span>
    </div>
  );
}

/** Stamps on a card: the team's problem owner, and how taken the mentor's time is. */
function Stamps({ mentor }: { mentor: DoorMentorView }) {
  const busy = mentorBusy(mentor.open, mentor.booked ?? 0);
  if (!mentor.owner && !busy) return null;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {mentor.owner ? <Tag tone="text">{DOOR_COPY.ownerTag}</Tag> : null}
      {busy ? <Tag tone="action">{BUSY_TEXT[busy]}</Tag> : null}
    </div>
  );
}

/** Profile links, opened in a new tab. Each is 44px tall to tap. */
function Links({ mentor }: { mentor: DoorMentorView }) {
  if (!mentor.links?.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-5">
      {mentor.links.map((l) => (
        <li key={l.kind}>
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
            style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.text }}
          >
            {DOOR_COPY.linkLabel[l.kind]}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** One mentor in the gallery: who they are first, the times one tap away. */
function GalleryCard({ mentor, onOpen }: { mentor: DoorMentorView; onOpen: () => void }) {
  const sub = mentorSubLine(mentor);
  const full = mentor.open === 0;
  return (
    <li className="flex flex-col border" style={{ borderColor: v.rule }}>
      <div className="relative">
        <Portrait mentor={mentor} className="aspect-square w-full" />
        {/* On the photo's corner, on its own dark plate, so it reads on any picture. */}
        <div className="absolute bottom-0 left-0 empty:hidden px-3 py-1.5" style={{ background: "rgba(13,13,13,0.88)" }}>
          <Stamps mentor={mentor} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <ItemTitle as="h3">{mentorCallName(mentor)}</ItemTitle>
          {sub ? <Body secondary>{sub}</Body> : null}
        </div>
        {mentor.bio ? (
          <Body secondary className="line-clamp-3 whitespace-pre-line">
            {mentor.bio}
          </Body>
        ) : null}
        <Links mentor={mentor} />
        <div className="mt-auto pt-2">
          <Fine className="mb-2 tabular-nums">{full ? DOOR_COPY.fullNote : DOOR_COPY.openCount(mentor.open)}</Fine>
          <SecondaryButton onClick={onOpen} disabled={full} full arrow={!full}>
            {full ? DOOR_COPY.full : DOOR_COPY.see}
          </SecondaryButton>
        </div>
      </div>
    </li>
  );
}

function Gallery({ title, mentors, onOpen }: { title: string; mentors: DoorMentorView[]; onOpen: (id: string) => void }) {
  if (mentors.length === 0) return null;
  return (
    <section className="mt-10">
      <H2>{title}</H2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mentors.map((m) => (
          <GalleryCard key={m.mentorId} mentor={m} onOpen={() => onOpen(m.mentorId)} />
        ))}
      </ul>
    </section>
  );
}

/** One mentor opened: the whole profile, then each day's open times; the picked one takes the action colour. */
function MentorDetail({
  mentor,
  picked,
  onPick,
  onBack,
  disabled,
  topic,
  onTopic,
  topicError,
}: {
  mentor: DoorMentorView;
  picked: string | null;
  onPick: (p: Picked) => void;
  onBack: () => void;
  disabled: boolean;
  topic: string;
  onTopic: (text: string) => void;
  topicError: boolean;
}) {
  const top = useRef<HTMLDivElement>(null);
  const sub = mentorSubLine(mentor);
  // The gallery can be long: bring the opened profile to the top and move focus to it.
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    top.current?.focus({ preventScroll: true });
  }, [mentor.mentorId]);

  return (
    <section ref={top} tabIndex={-1} className="mt-8 scroll-mt-20 outline-none" aria-label={mentor.name}>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4"
        style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", fontWeight: 600, color: v.text }}
      >
        <Arrow dir="left" weight="bold" />
        {DOOR_COPY.backToAll}
      </button>

      <div className="mt-4 flex flex-col gap-5 border-t pt-6 sm:flex-row" style={{ borderColor: v.rule }}>
        <Portrait mentor={mentor} className="h-40 w-40 shrink-0" />
        <div className="min-w-0 space-y-2">
          <Stamps mentor={mentor} />
          <H2>{mentorCallName(mentor)}</H2>
          {sub ? <Body secondary>{sub}</Body> : null}
          {mentor.bio ? <Body className="whitespace-pre-line">{mentor.bio}</Body> : null}
          <Links mentor={mentor} />
        </div>
      </div>

      <div className="mt-8 border-t pt-6" style={{ borderColor: v.rule }}>
        <ItemTitle as="h3">{DOOR_COPY.pickTime}</ItemTitle>
        <div className="mt-3 space-y-4">
          {mentor.days.map((day) => (
            <div key={day.day}>
              <Body secondary>{day.label}</Body>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {day.slots.map((s) => {
                  const on = picked === s.key;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      disabled={disabled}
                      aria-pressed={on}
                      onClick={() => onPick({ key: s.key, slot: s.slot, mentorName: mentorCallName(mentor) })}
                      className={`${shell.button} ${shell.secondary} min-h-11 min-w-[4.5rem] rounded-[2px] px-4 text-base tabular-nums`}
                      style={{ fontFamily: EL_FONT.body, fontWeight: 600, ...(on ? { boxShadow: `inset 0 0 0 2px ${v.action}`, color: v.action } : {}) }}
                    >
                      {s.time}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {picked ? (
        <div className="mt-8 border-t pt-6" style={{ borderColor: v.rule }}>
          <label htmlFor={TOPIC_ID} className="block" style={{ fontFamily: EL_FONT.body, fontSize: 18, lineHeight: "28px", fontWeight: 600, color: v.text }}>
            {DOOR_COPY.topicLabel}
          </label>
          <Fine id={`${TOPIC_ID}-hint`} className="mt-1">
            {DOOR_COPY.topicHint}
          </Fine>
          <textarea
            id={TOPIC_ID}
            value={topic}
            onChange={(e) => onTopic(e.target.value)}
            rows={3}
            maxLength={TOPIC_MAX}
            required
            disabled={disabled}
            placeholder={DOOR_COPY.topicPlaceholder}
            aria-invalid={topicError ? true : undefined}
            aria-describedby={`${TOPIC_ID}-hint ${topicError ? `${TOPIC_ID}-error` : `${TOPIC_ID}-count`}`}
            className={`${shell.input} mt-3 block w-full resize-y rounded-[2px] px-4 py-3`}
            style={{ fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px" }}
          />
          {topicError ? (
            <p id={`${TOPIC_ID}-error`} role="alert" className="mt-1.5" style={{ fontFamily: EL_FONT.body, fontSize: 14, lineHeight: "22px", color: v.error }}>
              {DOOR_COPY.topicMissing}
            </p>
          ) : (
            <Fine id={`${TOPIC_ID}-count`} className="mt-1.5 tabular-nums">
              {DOOR_COPY.topicCount(Array.from(topic).length, TOPIC_MAX)}
            </Fine>
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * The mentor door: a gallery of who a team can talk to (the team's element
 * owners first), each with their profile, links and how taken their time is.
 * Opening one shows their open times; tap a time, say what the team wants to
 * talk about, then book it for the team.
 * The server decides everything (who the team is, whether the time is still
 * open); this only sends the picked "<mentor>|<start>" with the topic and shows the answer.
 */
export function MentorDoorPicker({
  owners,
  others,
  ownerHead,
  canBook,
}: {
  owners: DoorMentorView[];
  others: DoorMentorView[];
  ownerHead: string;
  canBook: boolean;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [topic, setTopic] = useState("");
  const [topicError, setTopicError] = useState(false);

  async function book() {
    if (!picked || busy) return;
    const cleaned = cleanTopic(topic);
    if (!cleaned) {
      // Say what is missing and put the cursor there, instead of a dead button.
      setTopicError(true);
      document.getElementById(TOPIC_ID)?.focus();
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/hackathon/elemental/mentors/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot: picked.key, topic: cleaned }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean; slot?: string; mentorName?: string };
      if (!res.ok) {
        setResult({ ok: false, text: data.error ?? DOOR_COPY.failed });
      } else {
        const when = mentorTimeLabel(data.slot ?? picked.slot);
        const name = data.mentorName || picked.mentorName;
        setResult({ ok: true, text: data.already ? DOOR_COPY.already(when, name) : DOOR_COPY.booked(when, name) });
        setPicked(null);
        setTopic("");
        // Booked: back to the gallery, where the team's talks list now shows it.
        setOpenId(null);
      }
      router.refresh();
    } catch {
      setResult({ ok: false, text: DOOR_COPY.failed });
    } finally {
      setBusy(false);
    }
  }

  // The opened mentor can drop off the list after a refresh (their last time went): fall back to the gallery.
  const opened = openId ? [...owners, ...others].find((m) => m.mentorId === openId && m.open > 0) ?? null : null;
  const disabled = busy || !canBook;
  const close = () => {
    setOpenId(null);
    setPicked(null);
    setTopicError(false);
  };

  return (
    <div>
      {result ? (
        <p
          role="status"
          className="mt-8 border-y py-4"
          style={{ borderColor: v.rule, fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: result.ok ? v.text : v.error }}
        >
          {result.text}
        </p>
      ) : null}

      {opened ? (
        <MentorDetail
          mentor={opened}
          picked={picked?.key ?? null}
          onPick={setPicked}
          onBack={close}
          disabled={disabled}
          topic={topic}
          onTopic={(text) => {
            setTopic(text);
            if (topicError) setTopicError(false);
          }}
          topicError={topicError}
        />
      ) : (
        <>
          {owners.length + others.length > 0 ? (
            <Body secondary className="mt-8">
              {DOOR_COPY.galleryLead}
            </Body>
          ) : null}
          <Gallery title={ownerHead} mentors={owners} onOpen={setOpenId} />
          <Gallery title={DOOR_COPY.otherHead} mentors={others} onOpen={setOpenId} />
        </>
      )}

      {picked && opened ? (
        <>
          {/* Room for the pinned bar, so it never covers the last times. */}
          <div aria-hidden="true" className="h-28" />
          <StickyBar>
            <div className="flex min-w-0 flex-1 flex-col justify-center">
              <ItemTitle as="p" className="truncate">
                {picked.mentorName}
              </ItemTitle>
              <Body secondary className="tabular-nums">
                {mentorTimeLabel(picked.slot)}
              </Body>
            </div>
            <PrimaryButton onClick={book} disabled={busy} className="shrink-0">
              {busy ? DOOR_COPY.booking : DOOR_COPY.book}
            </PrimaryButton>
          </StickyBar>
        </>
      ) : null}
    </div>
  );
}
